// Month-by-month MRR projection with bear, base and bull scenarios.

/**
 * @typedef {Object} ProjectionInput
 * @property {number} startMrr        MRR today
 * @property {number} newMrr          New-customer MRR added this month
 * @property {number} newGrowthPct    Monthly growth of new MRR (sales capacity ramp), percent
 * @property {number} churnPct        Monthly revenue churn on the opening balance, percent
 * @property {number} expansionPct    Monthly expansion on the opening balance, percent
 * @property {number} months          Horizon in months (1 to 60)
 */

/**
 * Project MRR forward. Each month:
 *   closing = opening + new + expansion - churned
 *   new grows by newGrowthPct; expansion and churn apply to the opening balance.
 * @param {ProjectionInput} p
 * @returns {{month:number, opening:number, newMrr:number, expansion:number, churned:number, closing:number}[]}
 */
export function project(p) {
  const months = Math.max(1, Math.min(60, Math.round(p.months)));
  const rows = [];
  let opening = p.startMrr;
  let fresh = p.newMrr;
  for (let m = 1; m <= months; m++) {
    const expansion = opening * (p.expansionPct / 100);
    const churned = opening * (p.churnPct / 100);
    const closing = Math.max(0, opening + fresh + expansion - churned);
    rows.push({ month: m, opening, newMrr: fresh, expansion, churned, closing });
    opening = closing;
    fresh = fresh * (1 + p.newGrowthPct / 100);
  }
  return rows;
}

/**
 * Documented scenario assumptions, applied to the base inputs:
 * - bear: new MRR x0.7, growth halved, churn x1.4, expansion x0.6
 * - bull: new MRR x1.3, growth x1.5, churn x0.7, expansion x1.3
 */
export const SCENARIOS = {
  bear: { newMrr: 0.7, newGrowthPct: 0.5, churnPct: 1.4, expansionPct: 0.6 },
  base: { newMrr: 1, newGrowthPct: 1, churnPct: 1, expansionPct: 1 },
  bull: { newMrr: 1.3, newGrowthPct: 1.5, churnPct: 0.7, expansionPct: 1.3 },
};

/** Run all three scenarios and summarise the end of the horizon. */
export function scenarios(p) {
  const out = {};
  for (const [name, k] of Object.entries(SCENARIOS)) {
    const rows = project({
      ...p,
      newMrr: p.newMrr * k.newMrr,
      newGrowthPct: p.newGrowthPct * k.newGrowthPct,
      churnPct: p.churnPct * k.churnPct,
      expansionPct: p.expansionPct * k.expansionPct,
    });
    const end = rows[rows.length - 1].closing;
    out[name] = { rows, endMrr: end, endArr: end * 12, growthPct: p.startMrr > 0 ? (end / p.startMrr - 1) * 100 : null };
  }
  return out;
}

/** Turn projection rows into CSV for spreadsheet export. */
export function toCsv(rows) {
  const head = "month,opening_mrr,new_mrr,expansion_mrr,churned_mrr,closing_mrr";
  const f = (n) => n.toFixed(2);
  return [head, ...rows.map((r) => [r.month, f(r.opening), f(r.newMrr), f(r.expansion), f(r.churned), f(r.closing)].join(","))].join("\n");
}
