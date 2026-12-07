import { test } from "node:test";
import assert from "node:assert/strict";
import { calcCommission, parseDeals, sortCommissionLines } from "../lib/commission.js";

const plan = { quota: 100000, baseRatePct: 10, acceleratorPct: 15, renewalRatePct: 3, thresholdPct: 50 };

test("parses deals and reports bad lines in plain language", () => {
  const { deals, errors } = parseDeals("Customer, type, acv\nAcme, new, $12,000\nbad line");
  assert.equal(deals.length, 1);
  assert.equal(deals[0].acv, 12000);
  assert.equal(errors.length, 1);
});

test("the deal that crosses quota is split across base and accelerator", () => {
  const r = calcCommission([{ customer: "A", type: "new", acv: 80000 }, { customer: "B", type: "expansion", acv: 40000 }], plan);
  assert.equal(r.lines[1].atBase, 20000);
  assert.equal(r.lines[1].atAccel, 20000);
  assert.equal(r.earned, 8000 + 2000 + 3000);
  assert.equal(r.attainmentPct, 120);
});

test("renewals pay a flat rate and don't count toward quota", () => {
  const r = calcCommission([{ customer: "A", type: "renewal", acv: 50000 }], plan);
  assert.equal(r.bookedTowardQuota, 0);
  assert.equal(r.earned, 1500);
});

test("below the threshold commission is held, not paid", () => {
  const r = calcCommission([{ customer: "A", type: "new", acv: 30000 }], plan);
  assert.equal(r.unlocked, false);
  assert.equal(r.payout, 0);
  assert.equal(r.held, 3000);
});

test("sortCommissionLines sorts by customer, acv, or commission without changing totals", () => {
  const r = calcCommission([
    { customer: "Zeta", type: "new", acv: 80000 },
    { customer: "Alpha", type: "renewal", acv: 50000 },
    { customer: "Mid", type: "expansion", acv: 40000 },
  ], plan);
  const byCustomer = sortCommissionLines(r.lines, "customer", "asc");
  assert.deepEqual(byCustomer.map((l) => l.customer), ["Alpha", "Mid", "Zeta"]);
  const byAcvDesc = sortCommissionLines(r.lines, "acv", "desc");
  assert.deepEqual(byAcvDesc.map((l) => l.acv), [80000, 50000, 40000]);
  const byCommAsc = sortCommissionLines(r.lines, "commission", "asc");
  assert.deepEqual(byCommAsc.map((l) => l.customer), ["Alpha", "Mid", "Zeta"]);
  assert.equal(byCommAsc.reduce((s, l) => s + l.commission, 0), r.earned);
  assert.deepEqual(r.lines.map((l) => l.customer), ["Zeta", "Alpha", "Mid"]);
});
