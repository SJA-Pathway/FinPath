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

test("an opening customer who leaves contributes churn exactly once", () => {
  // The account is already paying at the start of the period and never returns.
  const rows = movements([{ id: "1", mrr: [80, 0, 0] }], labels);
  assert.deepEqual(rows.map((r) => r.churned), [0, 80, 0]);
  assert.deepEqual(rows.map((r) => r.ending), [80, 0, 0]);
  assert.deepEqual(rows.map((r) => r.customers), [1, 0, 0]);
});

test("an account that never pays produces no movements or customer counts", () => {
  // A free account stays at zero throughout the reporting period.
  const rows = movements([{ id: "1", mrr: [0, 0, 0] }], labels);
  assert.deepEqual(rows, labels.map((label) => ({
    label, newMrr: 0, expansion: 0, reactivation: 0, contraction: 0, churned: 0, ending: 0, customers: 0,
  })));
});

test("both returns after churn count as reactivation", () => {
  // A new subscriber cancels twice and returns at a different price each time.
  const months = ["M1", "M2", "M3", "M4", "M5", "M6"];
  const rows = movements([{ id: "1", mrr: [0, 90, 0, 70, 0, 110] }], months);
  assert.deepEqual(rows.map((r) => r.newMrr), [0, 90, 0, 0, 0, 0]);
  assert.deepEqual(rows.map((r) => r.churned), [0, 0, 90, 0, 70, 0]);
  assert.deepEqual(rows.map((r) => r.reactivation), [0, 0, 0, 70, 0, 110]);
});

test("cohorts start at 100%", () => {
  const c = cohorts(accounts, labels);
  assert.equal(c[0].values[0], 100);
  assert.deepEqual(c[1].values, [100, 50]);
});
