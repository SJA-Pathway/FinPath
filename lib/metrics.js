// SaaS unit economics: ARR, ARPA, LTV, CAC payback and burn multiple.
// Every formula is documented so the numbers can be checked by hand.

/**
 * @typedef {Object} MetricsInput
 * @property {number} mrr               Monthly recurring revenue
 * @property {number} customers         Paying customers (accounts)
 * @property {number} monthlyChurnPct   Logo churn per month, in percent (e.g. 2.5)
 * @property {number} grossMarginPct    Gross margin, in percent (e.g. 78)
 * @property {number} [annualDiscountPct] Effective annual discount rate in percent, default 0
 * @property {number} cac               Blended customer acquisition cost per new customer
 * @property {number} netBurn           Net cash burned per month (positive number)
 * @property {number} netNewMrr         Net new MRR added per month (new + expansion - churn - contraction)
 */

const round = (n, dp = 2) => (Number.isFinite(n) ? Math.round(n * 10 ** dp) / 10 ** dp : null);

/**
 * End-of-month gross profit discounted at r = (1 + annual rate)^(1/12) - 1.
 * Summing profit * (1 - churn)^(t - 1) / (1 + r)^t from month 1 onward
 * gives profit / (churn + r). Churn is a monthly fraction.
 */
export function discountedLtv(monthlyProfit, churn, annualDiscountPct = 0) {
  const monthlyRate = Math.expm1(Math.log1p(annualDiscountPct / 100) / 12);
  return round(monthlyProfit / (churn + monthlyRate));
}

/**
 * Compute the core SaaS metrics.
 * - ARR = MRR x 12
 * - ARPA = MRR / customers
 * - Customer lifetime (months) = 1 / monthly churn
 * - LTV = ARPA x gross margin x lifetime
 * - CAC payback (months) = CAC / (ARPA x gross margin)
 * - Burn multiple = net burn / net new ARR (both per month, so the ratio is unitless)
 * @param {MetricsInput} input
 */
export function saasMetrics(input) {
  const { mrr, customers, monthlyChurnPct, grossMarginPct, cac, netBurn, netNewMrr } = input;
  const churn = monthlyChurnPct / 100;
  const gm = grossMarginPct / 100;
  const arr = mrr * 12;
  const arpa = customers > 0 ? mrr / customers : NaN;
  const lifetimeMonths = churn > 0 ? 1 / churn : Infinity;
  const ltv = arpa * gm * lifetimeMonths;
  const ltvToCac = cac > 0 ? ltv / cac : Infinity;
  const paybackMonths = arpa * gm > 0 ? cac / (arpa * gm) : Infinity;
  const netNewArr = netNewMrr * 12;
  const burnMultiple = netNewArr > 0 ? (netBurn * 12) / netNewArr : Infinity;
  const annualChurnPct = (1 - Math.pow(1 - churn, 12)) * 100;

  return {
    arr: round(arr),
    arpa: round(arpa),
    lifetimeMonths: round(lifetimeMonths, 1),
    annualChurnPct: round(annualChurnPct, 1),
    ltv: round(ltv),
    discountedLtv: discountedLtv(arpa * gm, churn, input.annualDiscountPct),
    ltvToCac: round(ltvToCac, 1),
    paybackMonths: round(paybackMonths, 1),
    burnMultiple: round(burnMultiple, 2),
    verdicts: verdicts({ ltvToCac, paybackMonths, burnMultiple, annualChurnPct }),
  };
}

/** Rule-of-thumb benchmarks. They are guides, not laws, and the copy says so. */
export function verdicts({ ltvToCac, paybackMonths, burnMultiple, annualChurnPct }) {
  const grade = (v, good, ok) => (v <= good ? "good" : v <= ok ? "ok" : "bad");
  return {
    ltvToCac: ltvToCac >= 3 ? "good" : ltvToCac >= 1.5 ? "ok" : "bad",
    paybackMonths: grade(paybackMonths, 12, 24),
    burnMultiple: grade(burnMultiple, 1.5, 3),
    annualChurnPct: grade(annualChurnPct, 10, 25),
  };
}
