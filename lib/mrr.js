// Revenue dashboard maths: MRR movements, net and gross retention, and revenue cohorts.

/**
 * @typedef {Object} Account
 * @property {string} id
 * @property {string} name
 * @property {string} plan
 * @property {number[]} mrr   MRR for each month of the period (0 when not a customer)
 */

/**
 * Classify the change in each account's MRR between consecutive months.
 * new: 0 -> >0 (first time), reactivation: 0 -> >0 (returning),
 * expansion / contraction: >0 -> more / less, churn: >0 -> 0.
 * @param {Account[]} accounts
 * @param {string[]} labels  Month labels, same length as each mrr array
 */
export function movements(accounts, labels) {
  const out = labels.map((label) => ({ label, newMrr: 0, expansion: 0, reactivation: 0, contraction: 0, churned: 0, ending: 0, customers: 0 }));
  for (const a of accounts) {
    let seen = false;
    a.mrr.forEach((v, i) => {
      const prev = i > 0 ? a.mrr[i - 1] : 0;
      const m = out[i];
      m.ending += v;
      if (v > 0) m.customers += 1;
      if (i === 0) { if (v > 0) seen = true; return; }
      if (prev === 0 && v > 0) { seen ? (m.reactivation += v) : (m.newMrr += v); seen = true; }
      else if (prev > 0 && v === 0) m.churned += prev;
      else if (v > prev) m.expansion += v - prev;
      else if (v < prev) m.contraction += prev - v;
    });
  }
  return out;
}

/**
 * Trailing-period retention, from accounts that were paying at the start month.
 * NRR = MRR of those accounts at the end / their MRR at the start.
 * GRR caps each account at its starting MRR, so expansion can't hide churn.
 */
export function retention(accounts, start = 0, end = accounts[0]?.mrr.length - 1) {
  let base = 0, net = 0, gross = 0;
  for (const a of accounts) {
    const s = a.mrr[start];
    if (!(s > 0)) continue;
    const e = a.mrr[end];
    base += s; net += e; gross += Math.min(s, e);
  }
  return { nrrPct: base ? (net / base) * 100 : null, grrPct: base ? (gross / base) * 100 : null };
}

/**
 * Revenue cohorts: accounts grouped by the month they first paid. Each row is the
 * cohort's MRR in later months as a percentage of its first-month MRR.
 */
export function cohorts(accounts, labels) {
  const rows = labels.map((label) => ({ label, size: 0, startMrr: 0, values: [] }));
  const totals = labels.map(() => labels.map(() => 0));
  for (const a of accounts) {
    const first = a.mrr.findIndex((v) => v > 0);
    if (first < 0) continue;
    rows[first].size += 1;
    rows[first].startMrr += a.mrr[first];
    for (let k = 0; first + k < labels.length; k++) totals[first][k] += a.mrr[first + k];
  }
  rows.forEach((r, i) => {
    r.values = r.startMrr ? totals[i].slice(0, labels.length - i).map((v) => (v / r.startMrr) * 100) : [];
  });
  return rows.filter((r) => r.size > 0);
}
