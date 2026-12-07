import { test } from "node:test";
import assert from "node:assert/strict";
import { cohorts, movements, retention } from "../lib/mrr.js";

const labels = ["M1", "M2", "M3"];
const accounts = [
  { id: "1", mrr: [100, 150, 150] }, // expansion
  { id: "2", mrr: [100, 0, 100] },   // churn then reactivation
  { id: "3", mrr: [0, 200, 100] },   // new then contraction
];

test("classifies every movement", () => {
  const [, m2, m3] = movements(accounts, labels);
  assert.deepEqual([m2.expansion, m2.churned, m2.newMrr, m2.ending], [50, 100, 200, 350]);
  assert.deepEqual([m3.reactivation, m3.contraction, m3.ending], [100, 100, 350]);
});

test("GRR never exceeds NRR and ignores expansion", () => {
  const r = retention(accounts);
  assert.equal(r.nrrPct, 125);
  assert.equal(r.grrPct, 100);
});

test("cohorts start at 100%", () => {
  const c = cohorts(accounts, labels);
  assert.equal(c[0].values[0], 100);
  assert.deepEqual(c[1].values, [100, 50]);
});
