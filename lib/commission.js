// Recurring sales commission with quota tiers, an accelerator and a payout threshold.

/**
 * Parse deals from CSV text: `customer, type, annual value`
 * where type is new, expansion or renewal. Blank lines and a header row are ignored.
 * @param {string} text
 * @returns {{deals:{customer:string,type:string,acv:number}[], errors:string[]}}
 */
export function parseDeals(text) {
  const deals = [];
  const errors = [];
  text.split(/\r?\n/).forEach((line, i) => {
    const raw = line.trim();
    if (!raw || /^customer\s*,/i.test(raw)) return;
    const [customer, type, ...rest] = raw.split(",").map((s) => s.trim());
    const value = rest.join("");
    const acv = Number(String(value ?? "").replace(/[$£€,\s]/g, ""));
    const t = (type || "").toLowerCase();
    if (!customer || value === "" || !["new", "expansion", "renewal"].includes(t) || !Number.isFinite(acv) || acv < 0) {
      errors.push(`Line ${i + 1} should look like "Customer name, new, 12000"`);
      return;
    }
    deals.push({ customer, type: t, acv });
  });
  return { deals, errors };
}

/**
 * @typedef {Object} Plan
 * @property {number} quota            Period quota in annual contract value
 * @property {number} baseRatePct      Rate on new and expansion ACV up to quota
 * @property {number} acceleratorPct   Rate on ACV above quota
 * @property {number} renewalRatePct   Rate on renewal ACV (never accelerated)
 * @property {number} thresholdPct     Attainment needed before anything pays out
 */

/**
 * Calculate commission. New and expansion ACV counts toward quota; the part of a
 * deal that crosses quota is split between the base and accelerated rates.
 * Renewals pay a flat rate and do not count toward quota. If attainment is below
 * the threshold, earned commission is held rather than paid.
 * @param {{customer:string,type:string,acv:number}[]} deals
 * @param {Plan} plan
 */
export function calcCommission(deals, plan) {
  let booked = 0;
  const lines = deals.map((d) => {
    if (d.type === "renewal") {
      return { ...d, atBase: 0, atAccel: 0, commission: d.acv * (plan.renewalRatePct / 100) };
    }
    const room = Math.max(0, plan.quota - booked);
    const atBase = Math.min(d.acv, room);
    const atAccel = d.acv - atBase;
    booked += d.acv;
    const commission = atBase * (plan.baseRatePct / 100) + atAccel * (plan.acceleratorPct / 100);
    return { ...d, atBase, atAccel, commission };
  });
  const earned = lines.reduce((s, l) => s + l.commission, 0);
  const attainmentPct = plan.quota > 0 ? (booked / plan.quota) * 100 : 0;
  const unlocked = attainmentPct >= plan.thresholdPct;
  const totalAcv = deals.reduce((s, d) => s + d.acv, 0);
  return {
    lines,
    bookedTowardQuota: booked,
    attainmentPct,
    unlocked,
    earned,
    payout: unlocked ? earned : 0,
    held: unlocked ? 0 : earned,
    effectiveRatePct: totalAcv > 0 ? (earned / totalAcv) * 100 : 0,
  };
}

/** Return a sorted copy of commission lines without altering quota allocation or totals. */
export function sortCommissionLines(lines, key, dir = "asc") {
  const copy = [...lines];
  if (!key) return copy;
  const sign = dir === "desc" ? -1 : 1;
  return copy.sort((a, b) => {
    if (key === "customer") return a.customer.localeCompare(b.customer) * sign;
    if (key === "acv" || key === "commission") return (a[key] - b[key]) * sign;
    return 0;
  });
}
