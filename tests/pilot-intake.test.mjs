import test from "node:test";
import assert from "node:assert/strict";
import { buildPilotEmail, isContactEmail } from "../lib/pilot-intake.ts";

const inquiry = { name: "Asha Example", email: "asha@example.com", company: "Example Co", role: "Backend Developer", timeline: "" };

test("pilot inquiry prepares an encoded draft for the configured contact", () => {
  const draft = buildPilotEmail("pilot@example.com", inquiry);
  assert.ok(draft);
  const url = new URL(draft);
  assert.equal(url.protocol, "mailto:");
  assert.equal(url.pathname, "pilot@example.com");
  assert.match(url.searchParams.get("body"), /Role to hire: Backend Developer/);
  assert.match(url.searchParams.get("body"), /Timeline: To discuss/);
});

test("pilot inquiry rejects missing, invalid and multiline fields", () => {
  assert.equal(isContactEmail(undefined), false);
  assert.equal(buildPilotEmail("invalid", inquiry), null);
  assert.equal(buildPilotEmail("pilot@example.com", { ...inquiry, email: "invalid" }), null);
  assert.equal(buildPilotEmail("pilot@example.com", { ...inquiry, company: " " }), null);
  assert.equal(buildPilotEmail("pilot@example.com", { ...inquiry, role: "x\ny" }), null);
  assert.equal(buildPilotEmail("pilot@example.com", { ...inquiry, name: "x".repeat(161) }), null);
});
