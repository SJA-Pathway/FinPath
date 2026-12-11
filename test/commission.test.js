import { test } from "node:test";
import assert from "node:assert/strict";
import { calcCommission, parseDeals } from "../lib/commission.js";

const plan = { quota: 100000, baseRatePct: 10, acceleratorPct: 15, renewalRatePct: 3, thresholdPct: 50 };

test("parses deals and reports bad lines in plain language", () => {
  const { deals, errors } = parseDeals("Customer, type, acv\nAcme, new, $12,000\nbad line");
  assert.equal(deals.length, 1);
  assert.equal(deals[0].acv, 12000);
  assert.equal(errors.length, 1);
});

test("recognizes an uppercase header and parses formatted annual values", () => {
  const csv = "CUSTOMER, TYPE, ACV\nCustomer, new, €12,000\nNorth, renewal, £12 000.50";
  assert.deepEqual(parseDeals(csv), {
    deals: [
      { customer: "Customer", type: "new", acv: 12000 },
      { customer: "North", type: "renewal", acv: 12000.5 },
    ],
    errors: [],
  });
});

test("a currency symbol alone is an error on its original line; zero is valid", () => {
  const { deals, errors } = parseDeals("CUSTOMER, TYPE, ACV\r\n\r\nA, new, £\r\nB, new, €0");
  assert.deepEqual(deals, [{ customer: "B", type: "new", acv: 0 }]);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /^Line 3\b/);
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
