import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { isInterviewProgressConflict, matchesExpectedAnswerCount } from "../lib/job-interview-progress.ts";

const migration = await readFile(new URL("../supabase/migrations/0032_atomic_interview_progress.sql", import.meta.url), "utf8");
const marker = " -- The row is already locked.";
const guardStart = migration.indexOf(marker);
const updateStart = migration.indexOf(" update public.job_ai_interviews set", guardStart);
assert.ok(guardStart >= 0 && updateStart > guardStart);
const guard = migration.slice(guardStart, updateStart);

test("expected counts and conflict messages are recognized", () => {
  assert.equal(matchesExpectedAnswerCount(2, 2), true);
  for (const value of [1, undefined, null, "2", 2.5]) assert.equal(matchesExpectedAnswerCount(value, 2), false);
  assert.equal(isInterviewProgressConflict("INTERVIEW_PROGRESS_CONFLICT"), true);
  assert.equal(isInterviewProgressConflict("Interview is no longer active"), true);
  assert.equal(isInterviewProgressConflict("Other database error"), false);
});

test("migration keeps the previous function unchanged outside the progress guard", async () => {
  const previous = (await readFile(new URL("../supabase/migrations/0020_job_ai_interview_reports.sql", import.meta.url), "utf8")).replaceAll("\r\n", "\n");
  const current = migration.replaceAll("\r\n", "\n");
  const start = "create function public.candidate_save_job_ai_interview(";
  const end = "\n$$;";
  const priorFunction = previous.slice(previous.indexOf(start), previous.indexOf(end, previous.indexOf(start)) + end.length);
  const newStart = "create or replace function public.candidate_save_job_ai_interview(";
  const newFunction = current.slice(current.indexOf(newStart), current.indexOf(end, current.indexOf(newStart)) + end.length);
  assert.equal(newFunction.replace(newStart, start).replace(guard.replaceAll("\r\n", "\n"), ""), priorFunction);
  assert.ok(newFunction.indexOf("for update;") < newFunction.indexOf(marker));
});

// Opt in only for a disposable local PostgreSQL database named zora_interview_test.
// The fixture exercises the migration's exact progress guard under real row locks.
const databaseUrl = process.env.ZORA_TEST_DATABASE_URL;
test("PostgreSQL serializes normal, duplicate, stale and simultaneous saves", { skip: !databaseUrl }, async () => {
  const url = new URL(databaseUrl);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.pathname === "/zora_interview_test", "Use a disposable local zora_interview_test database");
  const schema = "interview_test_" + randomUUID().replaceAll("-", "");
  const first = new pg.Client({ connectionString: databaseUrl });
  const second = new pg.Client({ connectionString: databaseUrl });
  await first.connect();
  await second.connect();
  try {
    await first.query(`create schema ${schema}`);
    await first.query(`create table ${schema}.interviews (id integer primary key, answer_count integer not null, transcript jsonb not null)`);
    await first.query(`insert into ${schema}.interviews values (1, 0, '[]')`);
    await first.query(`create function ${schema}.save_progress(p_answer_count integer, p_start boolean) returns integer language plpgsql as $$
      declare v_row ${schema}.interviews%rowtype;
      begin
        select * into v_row from ${schema}.interviews where id=1 for update;
        ${guard}
        update ${schema}.interviews set answer_count=p_answer_count,
          transcript=v_row.transcript || '["entry"]'::jsonb where id=1;
        return p_answer_count;
      end;
    $$`);
    const save = (client, count, start = false) => client.query(`select ${schema}.save_progress($1, $2) as count`, [count, start]);
    assert.equal((await save(first, 0, true)).rows[0].count, 0);
    await assert.rejects(save(first, 0, true), /INTERVIEW_PROGRESS_CONFLICT/);
    assert.equal((await save(first, 1)).rows[0].count, 1);
    await assert.rejects(save(first, 1), /INTERVIEW_PROGRESS_CONFLICT/);
    await assert.rejects(save(first, 0), /INTERVIEW_PROGRESS_CONFLICT/);

    await first.query("begin");
    assert.equal((await save(first, 2)).rows[0].count, 2);
    let settled = false;
    const competing = save(second, 2).then(value => { settled = true; return { value }; }, error => { settled = true; return { error }; });
    await new Promise(resolve => setTimeout(resolve, 100));
    assert.equal(settled, false, "competing save waits for the row lock");
    await first.query("commit");
    const result = await competing;
    assert.match(result.error?.message ?? "", /INTERVIEW_PROGRESS_CONFLICT/);
    const saved = await first.query(`select answer_count, jsonb_array_length(transcript) as entries from ${schema}.interviews where id=1`);
    assert.deepEqual(saved.rows[0], { answer_count: 2, entries: 3 });
  } finally {
    await first.query("rollback").catch(() => {});
    await first.query(`drop schema if exists ${schema} cascade`);
    await Promise.all([first.end(), second.end()]);
  }
});
