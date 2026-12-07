// Small dependency-free SVG charts with hover tooltips, styled by CSS variables.
// Series colours come from --s1..--s4; text always uses the ink tokens.

const NS = "http://www.w3.org/2000/svg";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Round numbers for axis ticks: 1, 2, 2.5, 5 x 10^n. */
export function niceTicks(min, max, count = 4) {
  if (min === max) max = min + 1;
  const span = max - min;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) ?? 10 * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(+v.toFixed(10));
  return ticks;
}

function frame(el, { height = 300, ariaLabel }) {
  el.classList.add("chart");
  const width = Math.max(300, el.clientWidth || 600);
  el.innerHTML = `<svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" role="img" aria-label="${esc(ariaLabel)}"></svg><div class="tip" role="status" hidden></div>`;
  return { svg: el.querySelector("svg"), tip: el.querySelector(".tip"), width, height };
}

function showTip(el, tip, html, x, y) {
  tip.innerHTML = html;
  tip.hidden = false;
  const w = tip.offsetWidth;
  const box = el.clientWidth;
  tip.style.left = `${Math.max(4, Math.min(box - w - 4, x - w / 2))}px`;
  tip.style.top = `${Math.max(0, y - tip.offsetHeight - 14)}px`;
}

function axes(svg, { x0, x1, y, ticks, fmt, width }) {
  let g = "";
  ticks.forEach((t) => {
    g += `<line class="grid" x1="${x0}" x2="${x1}" y1="${y(t)}" y2="${y(t)}"/>`;
    g += `<text class="axis" x="${x0 - 8}" y="${y(t) + 4}" text-anchor="end">${esc(fmt(t))}</text>`;
  });
  svg.insertAdjacentHTML("beforeend", g);
  return width;
}

/**
 * Line chart. series: [{ name, values:number[], cls:"s1".."s4", dash?:boolean }]
 * labels: x labels. fmt: value formatter.
 */
export function lineChart(el, { labels, series, fmt = String, height = 300, ariaLabel = "Line chart", labelEvery }) {
  const { svg, tip, width } = frame(el, { height, ariaLabel });
  const all = series.flatMap((s) => s.values);
  const ticks = niceTicks(Math.min(0, ...all), Math.max(...all));
  const pad = { l: 58, r: width < 420 ? 56 : 80, t: 16, b: 34 };
  const x = (i) => pad.l + (i * (width - pad.l - pad.r)) / Math.max(1, labels.length - 1);
  const y = (v) => height - pad.b - ((v - ticks[0]) / (ticks.at(-1) - ticks[0])) * (height - pad.t - pad.b);
  axes(svg, { x0: pad.l, x1: width - pad.r, y, ticks, fmt, width });
  const every = labelEvery ?? Math.ceil(labels.length / Math.max(2, Math.floor((width - pad.l - pad.r) / 70)));
  let g = "";
  labels.forEach((l, i) => { if (i % every === 0 || i === labels.length - 1) g += `<text class="axis" x="${x(i)}" y="${height - 10}" text-anchor="middle">${esc(l)}</text>`; });
  // Direct labels at the line ends, nudged apart so they never overlap.
  const ends = series.map((s) => ({ s, y: y(s.values.at(-1)) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 16) ends[i].y = ends[i - 1].y + 16;
  series.forEach((s) => {
    const d = s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
    g += `<path class="line ${s.cls}${s.dash ? " dash" : ""}" d="${d}" pathLength="1"/>`;
  });
  ends.forEach(({ s, y: ly }) => {
    g += `<circle class="end ${s.cls}" cx="${x(labels.length - 1)}" cy="${y(s.values.at(-1))}" r="4"/>`;
    g += `<text class="dlabel" x="${x(labels.length - 1) + 10}" y="${ly + 4}">${esc(s.name)}</text>`;
  });
  g += `<line class="cross" y1="${pad.t}" y2="${height - pad.b}" x1="-10" x2="-10"/>`;
  svg.insertAdjacentHTML("beforeend", g);
  const cross = svg.querySelector(".cross");
  const hit = document.createElementNS(NS, "rect");
  Object.entries({ x: pad.l, y: pad.t, width: width - pad.l - pad.r, height: height - pad.t - pad.b, fill: "transparent" }).forEach(([k, v]) => hit.setAttribute(k, v));
  svg.appendChild(hit);
  const move = (e) => {
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * width;
    const i = Math.max(0, Math.min(labels.length - 1, Math.round(((px - pad.l) / (width - pad.l - pad.r)) * (labels.length - 1))));
    cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.style.opacity = 1;
    const rows = series.map((s) => `<span class="sw ${s.cls}"></span>${esc(s.name)} <b>${esc(fmt(s.values[i]))}</b>`).join("<br>");
    showTip(el, tip, `<strong>${esc(labels[i])}</strong><br>${rows}`, (x(i) / width) * r.width, (Math.min(...series.map((s) => y(s.values[i]))) / height) * r.height);
  };
  hit.addEventListener("pointermove", move);
  hit.addEventListener("pointerleave", () => { tip.hidden = true; cross.style.opacity = 0; });
}

/**
 * Diverging bar chart for movements: each item has positive stacks above zero and
 * negative stacks below. stacks: [{ key, name, cls, sign: 1|-1 }]
 */
export function stackedBars(el, { labels, rows, stacks, fmt = String, height = 300, ariaLabel = "Bar chart" }) {
  const { svg, tip, width } = frame(el, { height, ariaLabel });
  const pos = rows.map((r) => stacks.filter((s) => s.sign > 0).reduce((t, s) => t + r[s.key], 0));
  const neg = rows.map((r) => stacks.filter((s) => s.sign < 0).reduce((t, s) => t + r[s.key], 0));
  const ticks = niceTicks(-Math.max(...neg), Math.max(...pos));
  const pad = { l: 64, r: 12, t: 16, b: 34 };
  const band = (width - pad.l - pad.r) / labels.length;
  const bw = Math.min(34, band * 0.62);
  const y = (v) => height - pad.b - ((v - ticks[0]) / (ticks.at(-1) - ticks[0])) * (height - pad.t - pad.b);
  axes(svg, { x0: pad.l, x1: width - pad.r, y, ticks, fmt, width });
  let g = `<line class="zero" x1="${pad.l}" x2="${width - pad.r}" y1="${y(0)}" y2="${y(0)}"/>`;
  const every = Math.ceil(labels.length / Math.max(2, Math.floor((width - pad.l) / 56)));
  rows.forEach((r, i) => {
    const cx = pad.l + band * i + band / 2;
    let up = 0, down = 0;
    stacks.forEach((s) => {
      const v = r[s.key];
      if (!v) return;
      const a = s.sign > 0 ? y(up + v) : y(-down);
      const b = s.sign > 0 ? y(up) : y(-(down + v));
      if (s.sign > 0) up += v; else down += v;
      const h = Math.max(1, b - a - 2);
      g += `<rect class="bar-seg ${s.cls}" x="${cx - bw / 2}" y="${a + (s.sign > 0 ? 0 : 2)}" width="${bw}" height="${h}" rx="3" style="animation-delay:${i * 40}ms"/>`;
    });
    g += `<rect class="hit" data-i="${i}" x="${cx - band / 2}" y="${pad.t}" width="${band}" height="${height - pad.t - pad.b}" fill="transparent"/>`;
    if (i % every === 0) g += `<text class="axis" x="${cx}" y="${height - 10}" text-anchor="middle">${esc(labels[i])}</text>`;
  });
  svg.insertAdjacentHTML("beforeend", g);
  svg.querySelectorAll(".hit").forEach((h) => {
    h.addEventListener("pointerenter", () => {
      const i = +h.dataset.i;
      const r = svg.getBoundingClientRect();
      const lines = stacks.map((s) => `<span class="sw ${s.cls}"></span>${esc(s.name)} <b>${s.sign < 0 ? "−" : "+"}${esc(fmt(rows[i][s.key]))}</b>`).join("<br>");
      const cx = pad.l + band * i + band / 2;
      showTip(el, tip, `<strong>${esc(labels[i])}</strong><br>${lines}`, (cx / width) * r.width, (y(pos[i]) / height) * r.height);
    });
    h.addEventListener("pointerleave", () => (tip.hidden = true));
  });
}

/** Horizontal bars, one series: [{ label, value, note? }] */
export function hBars(el, { items, fmt = String, ariaLabel = "Bar chart", cls = "s1" }) {
  el.classList.add("hbars");
  const max = Math.max(...items.map((d) => d.value), 1);
  el.innerHTML = `<ul role="list" aria-label="${esc(ariaLabel)}">${items
    .map((d, i) => `<li><span class="hb-label">${esc(d.label)}</span><span class="hb-track"><span class="hb-fill ${d.cls ?? cls}" style="width:${(100 * d.value) / max}%;animation-delay:${i * 50}ms"></span></span><span class="hb-val">${esc(fmt(d.value))}${d.note ? ` <small>${esc(d.note)}</small>` : ""}</span></li>`)
    .join("")}</ul>`;
}

export function legend(items) {
  return `<ul class="legend">${items.map((s) => `<li><span class="sw ${s.cls}${s.dash ? " dash" : ""}"></span>${esc(s.name)}</li>`).join("")}</ul>`;
}
