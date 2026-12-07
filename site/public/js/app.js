import { saasMetrics } from "./lib/metrics.js";
import { scenarios, toCsv } from "./lib/projection.js";
import { calcCommission, parseDeals, sortCommissionLines } from "./lib/commission.js";
import { cohorts, movements, retention } from "./lib/mrr.js";
import { legend, lineChart, stackedBars } from "./charts.js";
import { initBoard } from "./board.js";

const REPO = "https://github.com/SJA-Pathway/FinPath";
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const money = (n) => (n == null || !Number.isFinite(n) ? "∞" : usd0.format(n));
const short = (n) => {
  const a = Math.abs(n);
  const s = a >= 1e6 ? `${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M` : a >= 1e3 ? `${(a / 1e3).toFixed(a >= 1e5 ? 0 : 1)}k` : `${Math.round(a)}`;
  return `${n < 0 ? "−" : ""}$${s}`;
};
const pct = (n, dp = 1) => (n == null || !Number.isFinite(n) ? "n/a" : `${n.toFixed(dp)}%`);
const num = (form) => Object.fromEntries([...form.querySelectorAll("input[type=number]")].map((i) => [i.name, Number(i.value) || 0]));

const ICON = {
  good: `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  ok: `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M5 12h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  bad: `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 7v6M12 17v.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/></svg>`,
};
const VERDICT = { good: "Healthy", ok: "Watch", bad: "Needs work" };
const kpi = (label, value, verdict, formula) =>
  `<div class="kpi"><dt>${esc(label)}</dt><dd>${esc(value)}</dd>${verdict ? `<span class="verdict ${verdict}">${ICON[verdict]}${VERDICT[verdict]}</span>` : ""}${formula ? `<p class="formula">${esc(formula)}</p>` : ""}</div>`;

// ------------------------------------------------------------- Dashboard

let book = null;
let plan = "";

function renderDashboard() {
  const out = $("#dash-out");
  if (!book) return;
  const accounts = plan ? book.accounts.filter((a) => a.plan === plan) : book.accounts;
  if (!accounts.length) {
    out.innerHTML = `<p class="empty">No ${esc(plan)} customers in this sample. Pick another plan.</p>`;
    return;
  }
  const labels = book.labels.map((l) => l.slice(0, 3));
  const mv = movements(accounts, book.labels).map((m) => ({ ...m, added: m.newMrr + m.reactivation }));
  const last = mv.at(-1);
  const ret = retention(accounts);
  const growth = mv[0].ending ? (last.ending / mv[0].ending - 1) * 100 : null;
  const cs = cohorts(accounts, book.labels);
  out.innerHTML = `
    <dl class="kpis">
      ${kpi("MRR (Dec)", short(last.ending), null, `${growth == null ? "" : `${growth >= 0 ? "+" : ""}${growth.toFixed(0)}% since Jan`}`)}
      ${kpi("ARR run rate", short(last.ending * 12), null, "Dec MRR × 12")}
      ${kpi("Net revenue retention", pct(ret.nrrPct, 0), ret.nrrPct >= 100 ? "good" : ret.nrrPct >= 90 ? "ok" : "bad", "Jan customers, Dec vs Jan MRR")}
      ${kpi("Gross revenue retention", pct(ret.grrPct, 0), ret.grrPct >= 85 ? "good" : ret.grrPct >= 70 ? "ok" : "bad", "Same, expansion capped")}
      ${kpi("Customers", String(last.customers), null, `${mv[0].customers} in Jan`)}
    </dl>
    <h4 class="out-h">MRR movements by month</h4>
    ${legend(STACKS)}
    <div id="mv-chart"></div>
    <h4 class="out-h" style="margin-top:28px">Revenue cohorts <small class="help">MRR kept, as % of each cohort's first month</small></h4>
    <div class="table-wrap"><table class="data heat"><thead><tr><th>Cohort</th><th>Accounts</th>${labels.map((_, i) => `<th>M${i}</th>`).join("")}</tr></thead>
    <tbody>${cs.map((c) => `<tr><td>${esc(c.label.slice(0, 3))}</td><td>${c.size}</td>${labels.map((_, i) => (i < c.values.length ? heat(c.values[i]) : "<td></td>")).join("")}</tr>`).join("")}</tbody></table></div>`;
  stackedBars($("#mv-chart"), { labels, rows: mv, stacks: STACKS, fmt: short, ariaLabel: "Monthly MRR movements: new, expansion and reactivation above zero; contraction and churn below" });
}
const STACKS = [
  { key: "added", name: "New & reactivated", cls: "s1", sign: 1 },
  { key: "expansion", name: "Expansion", cls: "s3", sign: 1 },
  { key: "contraction", name: "Contraction", cls: "s4", sign: -1 },
  { key: "churned", name: "Churn", cls: "s2", sign: -1 },
];
// Sequential single-hue heat: the accent, mixed in by value (capped at 150%).
function heat(v) {
  const t = Math.max(0, Math.min(1, v / 150));
  return `<td class="c" style="background:color-mix(in srgb, var(--s1) ${Math.round(8 + t * 52)}%, var(--card))">${Math.round(v)}%</td>`;
}

// ------------------------------------------------------- Unit economics

function renderMetrics() {
  const m = saasMetrics(num($("#f-metrics")));
  const v = m.verdicts;
  $("#metrics-out").innerHTML = `
    <dl class="kpis">
      ${kpi("ARR", short(m.arr), null, "MRR × 12")}
      ${kpi("ARPA / month", money(m.arpa), null, "MRR ÷ customers")}
      ${kpi("Customer lifetime", m.lifetimeMonths == null ? "∞" : `${m.lifetimeMonths} mo`, null, "1 ÷ monthly churn")}
      ${kpi("Annual churn", pct(m.annualChurnPct), v.annualChurnPct, "1 − (1 − churn)¹²")}
      ${kpi("LTV", money(m.ltv), null, "ARPA × margin × lifetime")}
      ${kpi("LTV : CAC", m.ltvToCac == null ? "∞" : `${m.ltvToCac}×`, v.ltvToCac, "Aim for 3× or more")}
      ${kpi("CAC payback", m.paybackMonths == null ? "∞" : `${m.paybackMonths} mo`, v.paybackMonths, "CAC ÷ (ARPA × margin)")}
      ${kpi("Burn multiple", m.burnMultiple == null ? "∞" : `${m.burnMultiple}×`, v.burnMultiple, "Net burn ÷ net new ARR")}
    </dl>
    ${summaryLine(m)}`;
}
function summaryLine(m) {
  const bad = Object.entries(m.verdicts).filter(([, x]) => x === "bad").map(([k]) => ({ ltvToCac: "LTV : CAC", paybackMonths: "CAC payback", burnMultiple: "burn multiple", annualChurnPct: "annual churn" })[k]);
  return bad.length
    ? `<p class="callout bad">${ICON.bad}<span>Look closer at <strong>${bad.join(", ")}</strong>. Each one links back to an input on the left, so try nudging it to see what would need to change.</span></p>`
    : `<p class="callout good">${ICON.good}<span>Every metric is inside the usual benchmarks. The next question is whether growth is fast enough, which the Projection tab can answer.</span></p>`;
}

// ------------------------------------------------------------ Projection

let lastBase = [];
function renderProjection() {
  const p = num($("#f-projection"));
  const s = scenarios(p);
  lastBase = s.base.rows;
  const labels = ["Now", ...s.base.rows.map((r) => `M${r.month}`)];
  const series = [
    { name: "Bull", cls: "s4", values: [p.startMrr, ...s.bull.rows.map((r) => r.closing)], dash: true },
    { name: "Base", cls: "s1", values: [p.startMrr, ...s.base.rows.map((r) => r.closing)] },
    { name: "Bear", cls: "s2", values: [p.startMrr, ...s.bear.rows.map((r) => r.closing)], dash: true },
  ];
  $("#projection-out").innerHTML = `
    <h4 class="out-h">MRR over ${s.base.rows.length} months</h4>
    ${legend(series)}
    <div id="proj-chart"></div>
    <div class="table-wrap" style="margin-top:18px"><table class="data"><thead><tr><th>Scenario</th><th>Ending MRR</th><th>Ending ARR</th><th>Growth</th></tr></thead>
    <tbody>${["bear", "base", "bull"].map((k) => `<tr><td>${k[0].toUpperCase() + k.slice(1)}</td><td>${money(s[k].endMrr)}</td><td>${short(s[k].endArr)}</td><td>${s[k].growthPct == null ? "n/a" : `${s[k].growthPct >= 0 ? "+" : ""}${s[k].growthPct.toFixed(0)}%`}</td></tr>`).join("")}</tbody></table></div>`;
  lineChart($("#proj-chart"), { labels, series, fmt: short, ariaLabel: "Projected MRR for bear, base and bull scenarios" });
}

// ------------------------------------------------------------ Commission

const SAMPLE_DEALS = `Customer, type, annual value
Juniper Dental, new, 28800
Harbor Freight Co, expansion, 14400
Saffron Coffee, renewal, 7200
Kestrel Robotics, new, 71520
Willow Architects, new, 35880
Nimbus Media, expansion, 21600
Orchard Clinic, renewal, 23880
Tidal Logistics, new, 42000`;

let commSort = { key: null, dir: "asc" };

function sortHeader(key, label) {
  const active = commSort.key === key;
  const aria = active ? (commSort.dir === "asc" ? "ascending" : "descending") : "none";
  const arrow = active ? (commSort.dir === "asc" ? " ↑" : " ↓") : "";
  return `<th aria-sort="${aria}"><button type="button" class="sort-btn" data-sort="${key}">${label}${arrow}</button></th>`;
}

function renderCommission(focusSortKey = null) {
  const form = $("#f-commission");
  const { deals, errors } = parseDeals(form.deals.value);
  const out = $("#commission-out");
  if (!deals.length) {
    out.innerHTML = `<p class="callout bad">${ICON.bad}<span>Add at least one deal, one per line, like <code>Juniper Dental, new, 28800</code>.</span></p>`;
    return;
  }
  const r = calcCommission(deals, num(form));
  const lines = sortCommissionLines(r.lines, commSort.key, commSort.dir);
  out.innerHTML = `
    ${errors.length ? `<p class="callout bad">${ICON.bad}<span>${errors.map(esc).join("<br>")}. Those lines were skipped.</span></p>` : ""}
    ${r.unlocked
      ? `<p class="callout good">${ICON.good}<span>Threshold reached, so commission pays out this quarter${r.attainmentPct > 100 ? ", with the accelerator on everything above quota" : ""}.</span></p>`
      : `<p class="callout bad">${ICON.bad}<span>Attainment is below the ${esc(form.thresholdPct.value)}% threshold, so ${money(r.held)} is held until it's reached.</span></p>`}
    <dl class="kpis">
      ${kpi("Quota attainment", pct(r.attainmentPct, 0), r.attainmentPct >= 100 ? "good" : r.unlocked ? "ok" : "bad", `${short(r.bookedTowardQuota)} of new + expansion ACV`)}
      ${kpi("Payout", money(r.payout), null, r.unlocked ? "Paid this quarter" : "Held")}
      ${kpi("Effective rate", pct(r.effectiveRatePct), null, "Commission ÷ all ACV")}
    </dl>
    <div class="table-wrap"><table class="data"><thead><tr>${sortHeader("customer", "Customer")}<th>Type</th>${sortHeader("acv", "ACV")}<th>At base</th><th>Accelerated</th>${sortHeader("commission", "Commission")}</tr></thead>
    <tbody>${lines.map((l) => `<tr><td>${esc(l.customer)}</td><td>${esc(l.type)}</td><td>${money(l.acv)}</td><td>${l.type === "renewal" ? "–" : money(l.atBase)}</td><td>${l.atAccel ? money(l.atAccel) : "–"}</td><td>${money(l.commission)}</td></tr>`).join("")}</tbody>
    <tfoot><tr><td colspan="5">Earned</td><td>${money(r.earned)}</td></tr></tfoot></table></div>`;
  out.querySelectorAll("button[data-sort]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const key = btn.dataset.sort;
      commSort = commSort.key === key
        ? { key, dir: commSort.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" };
      renderCommission(key);
    }),
  );
  if (typeof focusSortKey === "string") out.querySelector(`button[data-sort="${focusSortKey}"]`)?.focus();
}

// ----------------------------------------------------------------- Tabs

const RENDER = { dashboard: renderDashboard, metrics: renderMetrics, projection: renderProjection, commission: renderCommission };
let tool = "dashboard";
function selectTool(next) {
  tool = next;
  document.querySelectorAll("#demo .tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tool === next)));
  document.querySelectorAll("#demo .panel").forEach((p) => { p.hidden = p.id !== `p-${next}`; if (!p.hidden) p.classList.add("in"); });
  RENDER[next]();
}
document.querySelectorAll("#demo .tabs button").forEach((b) => b.addEventListener("click", () => selectTool(b.dataset.tool)));
$("#f-metrics").addEventListener("input", renderMetrics);
$("#f-projection").addEventListener("input", renderProjection);
$("#f-commission").addEventListener("input", renderCommission);
document.querySelectorAll("form").forEach((f) => f.addEventListener("submit", (e) => e.preventDefault()));
$("#reset-deals").addEventListener("click", () => { $("#f-commission").deals.value = SAMPLE_DEALS; renderCommission(); });
$("#csv").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([toCsv(lastBase)], { type: "text/csv" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "finpath-projection-base.csv" });
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$("#plan-filter").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  plan = b.dataset.plan;
  $("#plan-filter").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  renderDashboard();
});
let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => RENDER[tool](), 200); });

$("#f-commission").deals.value = SAMPLE_DEALS;
fetch("/data/accounts.json")
  .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
  .then((d) => { book = d; if (tool === "dashboard") renderDashboard(); })
  .catch(() => { $("#dash-out").innerHTML = `<p class="callout bad">${ICON.bad}<span>The sample data didn't load. Refresh the page, or open <a href="${REPO}/blob/main/data/accounts.json">data/accounts.json</a> on GitHub.</span></p>`; });

initBoard({ repo: REPO, site: "https://finpath.sjapathway.com", extraStats: (t) => [["Open AI tasks", t.filter((x) => x.track === "ai").length]] });
