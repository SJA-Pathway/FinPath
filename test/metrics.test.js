import { test } from "node:test";
import assert from "node:assert/strict";
import { saasMetrics } from "../lib/metrics.js";

const base = { mrr: 50000, customers: 250, monthlyChurnPct: 2, grossMarginPct: 80, cac: 1200, netBurn: 60000, netNewMrr: 4000 };

test("ARR, ARPA and lifetime follow their definitions", () => {
  const m = saasMetrics(base);
  assert.equal(m.arr, 600000);
  assert.equal(m.arpa, 200);
  assert.equal(m.lifetimeMonths, 50);
});

test("LTV, LTV:CAC and payback", () => {
  const m = saasMetrics(base);
  assert.equal(m.ltv, 8000); // 200 * 0.8 * 50
  assert.equal(m.ltvToCac, 6.7);
  assert.equal(m.paybackMonths, 7.5); // 1200 / 160
  assert.equal(m.verdicts.ltvToCac, "good");
});

test("burn multiple is net burn over net new ARR", () => {
  const m = saasMetrics(base);
  assert.equal(m.burnMultiple, 15); // 720k / 48k
  assert.equal(m.verdicts.burnMultiple, "bad");
});

test("zero churn gives an infinite lifetime rather than a crash", () => {
  const m = saasMetrics({ ...base, monthlyChurnPct: 0 });
  assert.equal(m.lifetimeMonths, null);
  assert.equal(m.ltv, null);
});
