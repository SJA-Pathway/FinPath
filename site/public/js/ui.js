// Page chrome: theme toggle, scroll reveals, nav state, the revenue-staircase hero, challenge counter and copy buttons.
(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.add("js");

  // Theme: system by default, toggle saves a choice.
  const isDark = () => root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  const themeBtn = document.getElementById("theme");
  const label = () => themeBtn.setAttribute("aria-label", isDark() ? "Switch to light mode" : "Switch to dark mode");
  label();
  themeBtn.addEventListener("click", () => {
    root.dataset.theme = isDark() ? "light" : "dark";
    try { localStorage.setItem("sja-theme", root.dataset.theme); } catch (e) { /* storage blocked: still works this visit */ }
    label();
  });

  // Nav gets a surface once you scroll.
  const nav = document.getElementById("nav");
  const onScroll = () => nav.classList.toggle("scrolled", scrollY > 12);
  onScroll(); addEventListener("scroll", onScroll, { passive: true });

  // Reveal on scroll, with a small stagger for siblings.
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const sibs = [...e.target.parentElement.children].filter((c) => c.classList.contains("reveal"));
      e.target.style.transitionDelay = `${Math.min(sibs.indexOf(e.target), 6) * 70}ms`;
      e.target.classList.add("in"); io.unobserve(e.target);
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  // Challenge counter counts up to 50 when it comes into view.
  const count = document.getElementById("count");
  if (count) new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting) return; o.disconnect();
    if (reduce) { count.textContent = "50"; return; }
    const t0 = performance.now();
    const step = (t) => { const p = Math.min(1, (t - t0) / 1600); count.textContent = Math.round(50 * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }, { threshold: .5 }).observe(count);

  // Copy buttons.
  document.querySelectorAll(".copy").forEach((b) => b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(document.querySelector(b.dataset.copy).innerText); b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1600); } catch (e) { /* clipboard blocked: text stays selectable */ }
  }));

  // Hero: a revenue staircase. Monthly MRR bars rise one by one (retained revenue,
  // with new revenue stacked on top and churn dipping below the line), then a gold
  // line traces the growth and a glint keeps running along it.
  const cv = document.getElementById("ledger");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  let W = 0, H = 0, dpr = 1;
  const resize = () => { dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); if (reduce) draw(0); };
  let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const N = 16;
  let mrr = 38;
  const bars = Array.from({ length: N }, (_, i) => {
    const added = 3 + rnd() * 4 + i * 0.25, churn = 0.6 + rnd() * 1.6 + (i === 9 ? 2.4 : 0);
    const open = mrr; mrr = open + added - churn;
    return { open: open - churn, added, churn, close: mrr, born: 0.25 + i * 0.13 };
  });
  const max = mrr * 1.08;
  const css = (v) => getComputedStyle(root).getPropertyValue(v).trim();
  const ease = (p) => 1 - Math.pow(1 - p, 3);
  let mx = 0, my = 0;
  cv.parentElement.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - .5; my = (e.clientY - r.top) / r.height - .5; });
  const t0 = performance.now();
  function rr(x, y, w, h, r) { r = Math.min(r, w / 2, Math.abs(h) / 2); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, [r, r, 1, 1]) : ctx.rect(x, y, w, h); ctx.fill(); }
  function draw(now) {
    const t = reduce ? 20 : (now - t0) / 1000;
    const acc = css("--node"), ink = css("--ink-3"), line = css("--line");
    ctx.clearRect(0, 0, W, H);
    const L = W * 0.08 + mx * 6, R = W * 0.94 + mx * 6, base = H * 0.78 + my * 4, top = H * 0.16;
    const y = (v) => base - (v / max) * (base - top);
    // faint ledger rules
    ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.globalAlpha = .7;
    for (let k = 0; k <= 4; k++) { const yy = base - (k / 4) * (base - top); ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(R, yy); ctx.stroke(); }
    ctx.globalAlpha = 1;
    const band = (R - L) / N, bw = band * 0.56;
    const pts = [];
    bars.forEach((b, i) => {
      const p = ease(Math.max(0, Math.min(1, (t - b.born) / .7)));
      const x = L + band * i + (band - bw) / 2;
      const wob = reduce ? 0 : Math.sin(t * 1.3 + i) * 0.35 * Math.min(1, Math.max(0, t - 3));
      const open = b.open * p, add = (b.added + wob) * p;
      ctx.fillStyle = acc; ctx.globalAlpha = .22; rr(x, y(open), bw, base - y(open), 4);
      ctx.globalAlpha = .95; rr(x, y(open + add), bw, y(open) - y(open + add) - 2, 4);
      ctx.fillStyle = ink; ctx.globalAlpha = .45; const ch = (b.churn / max) * (base - top) * p; ctx.fillRect(x, base + 3, bw, ch);
      ctx.globalAlpha = 1;
      pts.push([x + bw / 2, y(open + add)]);
    });
    // growth line, drawn once the bars are up
    const lp = Math.max(0, Math.min(1, (t - 1.2) / 2.2));
    if (lp > 0) {
      const upto = lp * (pts.length - 1);
      ctx.strokeStyle = acc; ctx.lineWidth = 2.5; ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1] - 10);
      let end = pts[0];
      for (let i = 1; i <= Math.ceil(upto); i++) {
        const f = Math.min(1, upto - (i - 1)), a = pts[i - 1], b = pts[i];
        end = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        ctx.lineTo(end[0], end[1] - 10);
      }
      ctx.stroke();
      // leading dot, then a glint that travels the line forever
      const g = lp < 1 ? end : (() => { const f = ((t * .12) % 1) * (pts.length - 1), i = Math.floor(f), a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)], k = f - i; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; })();
      ctx.fillStyle = acc;
      ctx.globalAlpha = .2 + .1 * Math.sin(t * 3); ctx.beginPath(); ctx.arc(g[0], g[1] - 10, 13, 0, 7); ctx.fill();
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(g[0], g[1] - 10, 5, 0, 7); ctx.fill();
      // end marker
      if (lp === 1) { const e = pts.at(-1); ctx.beginPath(); ctx.arc(e[0], e[1] - 10, 4.5, 0, 7); ctx.fill(); }
    }
    ctx.strokeStyle = ink; ctx.globalAlpha = .6; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(L, base + 1.5); ctx.lineTo(R, base + 1.5); ctx.stroke(); ctx.globalAlpha = 1;
    if (!reduce) requestAnimationFrame(draw);
  }
  new ResizeObserver(resize).observe(cv);
  if (reduce) { new MutationObserver(() => draw(0)).observe(root, { attributes: true, attributeFilter: ["data-theme"] }); matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => draw(0)); }
  else requestAnimationFrame(draw);
})();
