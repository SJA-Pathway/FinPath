import { test } from "node:test";
import assert from "node:assert/strict";
import { saasMetrics } from "../lib/metrics.js";

const base = { mrr: 50000, customers: 250, monthlyChurnPct: 2, grossMarginPct: 80, cac: 1200, netBurn: 60000, netNewMrr: 4000 };

test("discounted LTV matches monthly spreadsheet cash flows", () => {
  // 12.682503% effective annual interest gives 1% monthly. In a spreadsheet,
  // sum 160 * 0.98^(month-1) / 1.01^month for months 1..600.
  const m = saasMetrics({ ...base, annualDiscountPct: 12.682503 });
  assert.equal(m.discountedLtv, 5333.33);
  assert.equal(m.ltv, 8000);
});

test("zero discount matches simple LTV and positive discount bounds zero-churn LTV", () => {
  assert.equal(saasMetrics(base).discountedLtv, saasMetrics(base).ltv);
  const perpetual = { ...base, monthlyChurnPct: 0 };
  assert.equal(saasMetrics(perpetual).discountedLtv, null);
  assert.equal(saasMetrics({ ...perpetual, annualDiscountPct: 12.682503 }).discountedLtv, 16000);
});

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
