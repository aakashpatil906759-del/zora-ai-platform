import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import pg from "pg";
import { mayEmailNotification, retryDelayMs } from "../lib/notification-delivery.ts";
import { createNotificationEmailProvider, EmailProviderError } from "../lib/notification-email.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const args = process.argv.slice(2);
const send = args.includes("--send");
const sinceIndex = args.indexOf("--since");
const since = sinceIndex < 0 ? null : args[sinceIndex + 1];
if (since && !Number.isFinite(Date.parse(since))) throw new Error("--since requires an ISO timestamp.");
if (!process.env.ZORA_DATABASE_URL) throw new Error("Set ZORA_DATABASE_URL before running the worker.");
const provider = createNotificationEmailProvider();
if (send && (!provider || !process.env.ZORA_DELIVERY_LEDGER || !process.env.NEXT_PUBLIC_SITE_URL)) {
  throw new Error("Sending requires the email provider, site URL and persistent ledger path.");
}
const site = new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000");
if (!["https:", "http:"].includes(site.protocol)) throw new Error("Invalid site URL.");
const workspaceUrl = new URL("/dashboard", site).toString();
const source = new pg.Client({ connectionString: process.env.ZORA_DATABASE_URL, connectionTimeoutMillis: 10000 });
let ledger;
const counts = { scanned: 0, eligible: 0, sent: 0, skipped: 0, retry: 0, review: 0 };

async function notification(id) {
  const result = await source.query(`select n.event_type, n.created_at::text as created_at, u.email,
      u.raw_user_meta_data as metadata from public.user_notifications n
      join auth.users u on u.id=n.recipient_id where n.id=$1 and u.email_confirmed_at is not null`, [id]);
  const row = result.rows[0];
  return row?.email && mayEmailNotification(row.event_type, row.created_at, row.metadata ?? {}) ? row : null;
}

try {
  await source.connect();
  if (!send) {
    const result = await source.query("select id from public.user_notifications where created_at >= $1::timestamptz order by created_at,id limit 500", [since || new Date(Date.now() - 86400000).toISOString()]);
    for (const row of result.rows) { counts.scanned++; if (await notification(row.id)) counts.eligible++; }
    console.log(JSON.stringify({ mode: "dry-run", ...counts, limit: 500 }));
  } else {
    const file = resolve(process.env.ZORA_DELIVERY_LEDGER);
    mkdirSync(dirname(file), { recursive: true });
    ledger = new DatabaseSync(file);
    ledger.exec(`pragma busy_timeout=5000;
      create table if not exists cursor_state (id integer primary key, created_at text not null, notification_id text not null);
      create table if not exists deliveries (id text primary key, state text not null, attempts integer not null default 0,
        next_at integer not null default 0, lease_until integer not null default 0, first_at integer,
        payload_hash text, provider_id text, last_error text);`);
    ledger.prepare("insert or ignore into cursor_state values (1,?,?)").run(since || new Date().toISOString(), "00000000-0000-0000-0000-000000000000");
    for (let batch = 0; batch < 50; batch++) {
      const cursor = ledger.prepare("select * from cursor_state where id=1").get();
      const result = await source.query(`select id,created_at::text as created_at from public.user_notifications
        where (created_at,id)>($1::timestamptz,$2::uuid) order by created_at,id limit 200`, [cursor.created_at, cursor.notification_id]);
      if (!result.rows.length) break;
      ledger.exec("begin immediate");
      try {
        const insert = ledger.prepare("insert or ignore into deliveries(id,state) values (?,'pending')");
        for (const row of result.rows) insert.run(row.id);
        const last = result.rows.at(-1);
        ledger.prepare("update cursor_state set created_at=?,notification_id=? where id=1").run(last.created_at, last.id);
        ledger.exec("commit");
      } catch (error) { ledger.exec("rollback"); throw error; }
      counts.scanned += result.rows.length;
    }
    const now = Date.now();
    const due = ledger.prepare(`select id from deliveries where (state='pending' and next_at<=?) or
      (state='sending' and lease_until<=?) order by next_at limit 100`).all(now, now);
    for (const { id } of due) {
      const time = Date.now();
      const claim = ledger.prepare(`update deliveries set state='sending',attempts=attempts+1,
        first_at=coalesce(first_at,?),lease_until=? where id=? and
        ((state='pending' and next_at<=?) or (state='sending' and lease_until<=?)) returning *`).get(time, time + 60000, id, time, time);
      if (!claim) continue;
      const finish = (state, reason = null, providerId = null) => ledger.prepare(
        "update deliveries set state=?,last_error=?,provider_id=?,lease_until=0 where id=?").run(state, reason, providerId, id);
      try {
        const row = await notification(id);
        if (!row) { finish("skipped", "not_eligible"); counts.skipped++; continue; }
        const message = { to: row.email, subject: "Your Zora workspace has an update", text: `You have a new Zora update. Open your workspace to view it: ${workspaceUrl}` };
        const hash = createHash("sha256").update(JSON.stringify([process.env.ZORA_NOTIFICATION_FROM, message])).digest("hex");
        if ((claim.payload_hash && claim.payload_hash !== hash) || time - claim.first_at > 20 * 3600000 || claim.attempts > 8) {
          finish("review", "retry_window_or_payload_changed"); counts.review++; continue;
        }
        ledger.prepare("update deliveries set payload_hash=? where id=?").run(hash, id);
        const result = await provider.send(message, `zora-notification/${id}`);
        finish("sent", null, result.providerMessageId); counts.sent++;
      } catch (error) {
        const retryable = !(error instanceof EmailProviderError) || error.status === 408 || error.status === 429 || error.status >= 500;
        if (!retryable || claim.attempts >= 8 || time - claim.first_at > 20 * 3600000) {
          finish("review", "delivery_failed"); counts.review++;
        } else {
          ledger.prepare("update deliveries set state='pending',next_at=?,lease_until=0,last_error='retry' where id=?")
            .run(Date.now() + retryDelayMs(claim.attempts), id); counts.retry++;
        }
      }
    }
    console.log(JSON.stringify({ mode: "send", ...counts }));
  }
} catch (error) {
  console.error(JSON.stringify({ mode: send ? "send" : "dry-run", error: "worker_failed", code: typeof error?.code === "string" ? error.code : null }));
  process.exitCode = 1;
} finally {
  ledger?.close();
  await source.end().catch(() => {});
}
