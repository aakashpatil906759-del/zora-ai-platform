import test from "node:test";
import assert from "node:assert/strict";
import { filterApplicants } from "../lib/applicant-filters.ts";

test("applicant filters combine stage and explicit profile fields without reordering", () => {
  const items = [
    { candidateName: "Asha", headline: "Engineer", city: "Pune", skills: ["React"], status: "applied" },
    { candidateName: "Dev", headline: null, city: "Mumbai", skills: ["React"], status: "shortlisted" },
  ];
  assert.deepEqual(filterApplicants(items, " react ", ""), items);
  assert.deepEqual(filterApplicants(items, "REACT", "shortlisted"), [items[1]]);
  assert.deepEqual(filterApplicants(items, "Pune", "shortlisted"), []);
});
