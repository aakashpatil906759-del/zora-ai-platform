import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { missingSchemaObject } from "../lib/database-schema-errors.ts";
import { interviewProviderError } from "../lib/job-interview-v2.ts";

const migrations = readdirSync(new URL("../supabase/migrations/", import.meta.url));
function migration(number) {
  const names = migrations.filter(name => name.startsWith(String(number).padStart(4, "0") + "_"));
  assert.equal(names.length, 1, `Expected one migration for ${number}`);
  return readFileSync(new URL("../supabase/migrations/" + names[0], import.meta.url), "utf8");
}

test("workspace migrations define the routines used by marketplace queries", () => {
  const contracts = {
    24: ["employer_application_qualification_evidence"],
    25: ["search_qualified_candidates"],
    26: ["start_full_stack_assessment", "submit_full_stack_assessment"],
    27: ["candidate_withdraw_job_application", "candidate_reapply_job_application"],
    28: ["get_role_work_sample", "start_role_work_sample", "submit_role_work_sample"],
    29: ["employer_request_candidate_introduction", "candidate_respond_to_contact_request", "candidate_list_contact_requests", "employer_list_candidate_introductions"],
    30: ["employer_reschedule_interview"],
  };
  for (const [number, names] of Object.entries(contracts)) {
    const sql = migration(number);
    for (const name of names) assert.match(sql, new RegExp(`create or replace function public\\.${name}\\s*\\(`, "i"), name);
  }
});

test("notification and job settings migrations match the application columns", () => {
  const notifications = migration(27);
  assert.match(notifications, /create table if not exists public\.user_notifications\s*\(/i);
  for (const column of ["id", "recipient_id", "event_type", "title", "body", "href", "created_at", "read_at"]) {
    assert.match(notifications, new RegExp(`\\b${column}\\s+(uuid|text|timestamptz)\\b`, "i"), column);
  }
  for (const event of ["intro_requested", "intro_accepted", "intro_declined", "intro_revoked", "interview_rescheduled"]) {
    assert.ok(migration(30).includes(`'${event}'`), event);
  }
  assert.match(migration(31), /alter table public\.jobs add column if not exists interview_settings jsonb not null/i);
});

test("missing schema is distinguished from other database failures", () => {
  assert.equal(missingSchemaObject({ code: "PGRST205", message: "Could not find public.user_notifications in schema cache" }, "user_notifications"), true);
  assert.equal(missingSchemaObject({ code: "42703", message: "column interview_settings does not exist" }, "interview_settings"), true);
  assert.equal(missingSchemaObject({ code: "42501", message: "permission denied for user_notifications" }, "user_notifications"), false);
  assert.equal(missingSchemaObject(null, "user_notifications"), false);
});

test("interview errors distinguish provider categories without exposing provider text", () => {
  for (const [status, code, category] of [[401, "invalid_api_key", "configuration"], [429, "project_spend_limit_exceeded", "quota"],
    [403, "model_access_denied", "model"], [400, "invalid_json_schema", "request"], [429, "rate_limit_exceeded", "rate_limit"], [500, "unknown", "provider"]]) {
    const result = interviewProviderError(status, { error: { code, message: "private input" } });
    assert.equal(result.category, category);
    assert.ok(!JSON.stringify(result).includes("private input"));
    assert.equal(result.diagnostic.status, status);
  }
});
