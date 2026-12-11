import { test } from "node:test";
import assert from "node:assert/strict";
import { project, scenarios, toCsv } from "../lib/projection.js";

const p = { startMrr: 10000, newMrr: 1000, newGrowthPct: 0, churnPct: 10, expansionPct: 0, months: 3 };

test("one month applies new, expansion and churn to the opening balance", () => {
  const [m1] = project(p);
  assert.equal(m1.closing, 10000 + 1000 - 1000);
});

test("horizon is clamped to 1..60 months", () => {
  assert.equal(project({ ...p, months: 0 }).length, 1);
  assert.equal(project({ ...p, months: 99 }).length, 60);
});

test("bull ends above base, base above bear", () => {
  const s = scenarios({ ...p, months: 24, newGrowthPct: 3, churnPct: 2, expansionPct: 1 });
  assert.ok(s.bull.endMrr > s.base.endMrr && s.base.endMrr > s.bear.endMrr);
});

test("CSV export has a header and one row per month", () => {
  const csv = toCsv(project(p)).split("\n");
  assert.equal(csv.length, 4);
  assert.match(csv[0], /^month,opening_mrr/);
});

test("CSV rounds each monetary column to cents and keeps trailing zeros", () => {
  const row = { month: 2, opening: 100.124, newMrr: 1.236, expansion: 0, churned: 2.5, closing: 98.86 };
  assert.equal(toCsv([row]).split("\n")[1], "2,100.12,1.24,0.00,2.50,98.86");
});

test("churn above 100% floors closing MRR at zero and carries it into the next month", () => {
  const [first, second] = project({ ...p, startMrr: 100, newMrr: 10, churnPct: 150, months: 2 });
  assert.equal(first.closing, 0);
  assert.equal(second.opening, 0);
  assert.equal(second.closing, 10);
});
