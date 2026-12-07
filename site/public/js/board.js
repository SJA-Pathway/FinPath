// Task board and feature cards, rendered from /data/tasks.json (a copy of the repo's tasks.json).

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const TRACK_LABEL = { ai: "AI feature", web: "Web development", content: "Content & docs", design: "Design" };
const LEVEL_LABEL = { "good-first-issue": "Good first issue", intermediate: "Intermediate", advanced: "Advanced" };
const PAGE = 24;

/** Split a task body into its summary paragraph and acceptance criteria bullets. */
function parseBody(body) {
  const [intro, rest = ""] = body.split(/\*\*Acceptance criteria\*\*/i);
  const criteria = rest.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
  return { summary: intro.replace(/[*`_]/g, "").trim(), criteria };
}
const inline = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");

export function initBoard({ repo, site, extraStats = () => [] }) {
  let board = { features: [], tasks: [] };
  let track = "";
  let shown = PAGE;

  const claimUrl = (t) => {
    const f = board.features.find((x) => x.id === t.feature);
    const body = `I'd like to work on **${t.id}: ${t.title}** (${f?.name ?? t.feature}).\n\n${t.body}\n\n**My plan:**\n- \n\n_Claimed from ${site}/#tasks_`;
    return `${repo}/issues/new?${new URLSearchParams({ title: `[${t.id}] ${t.title}`, body })}`;
  };
  const searchUrl = (t) => `${repo}/issues?q=${encodeURIComponent(`is:issue "[${t.id}]"`)}`;

  function renderTasks() {
    const feature = $("#f-feature").value, level = $("#f-level").value, status = $("#f-status").value;
    const list = board.tasks.filter((t) => (!track || t.track === track) && (!feature || t.feature === feature) && (!level || t.level === level) && (!status || t.status === status));
    $("#task-count").textContent = `${list.length} task${list.length === 1 ? "" : "s"} match`;
    $("#more-tasks").hidden = list.length <= shown;
    $("#task-list").innerHTML = list.length
      ? list.slice(0, shown).map((t) => {
          const f = board.features.find((x) => x.id === t.feature);
          const { summary, criteria } = parseBody(t.body);
          const action = t.status === "done"
            ? `<span class="badge done">Shipped</span>`
            : `<span class="claim"><a href="${searchUrl(t)}" rel="noopener">Taken?</a><a class="btn small" href="${claimUrl(t)}" rel="noopener">Claim on GitHub</a></span>`;
          return `<li class="task ${t.status}">
            <header><span class="id">${esc(t.id)}</span><span class="badge ${t.level}">${LEVEL_LABEL[t.level] ?? esc(t.level)}</span><span class="badge track">${TRACK_LABEL[t.track] ?? esc(t.track)}</span></header>
            <h3>${esc(t.title)}</h3>
            <p>${esc(summary)}</p>
            ${criteria.length ? `<details><summary>Acceptance criteria (${criteria.length})</summary><ul>${criteria.map((c) => `<li>${inline(c)}</li>`).join("")}</ul></details>` : ""}
            <footer><span>${esc(f?.name ?? t.feature)}</span>${action}</footer>
          </li>`;
        }).join("")
      : `<li class="empty">No tasks match these filters. Try another track or set the level to All.</li>`;
  }

  function renderFeatures() {
    $("#features-grid").innerHTML = board.features.map((f) => {
      const tasks = board.tasks.filter((t) => t.feature === f.id);
      const done = tasks.filter((t) => t.status === "done").length;
      return `<article class="feature">
        <span class="badge track">${tasks.length} tasks</span>
        <h3>${esc(f.name)}</h3>
        <p>${esc(f.summary)}</p>
        <div class="meta"><span>${done} of ${tasks.length} tasks done</span><span>${tasks.length - done} open</span></div>
        <div class="bar" role="img" aria-label="${done} of ${tasks.length} tasks done"><span style="width:${tasks.length ? (100 * done) / tasks.length : 0}%"></span></div>
        <a class="small" href="${repo}/blob/main/${f.module}" rel="noopener"><code>${esc(f.module)}</code></a>
      </article>`;
    }).join("");
  }

  function renderStats() {
    const open = board.tasks.filter((t) => t.status === "open");
    const stats = [["Tools", board.features.length], ["Open tasks", open.length], ...extraStats(open), ["Good first issues", open.filter((t) => t.level === "good-first-issue").length]];
    $("#stats").innerHTML = stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  }

  const reset = () => { shown = PAGE; renderTasks(); };
  document.querySelectorAll("#track-tabs button").forEach((b) => b.addEventListener("click", () => {
    track = b.dataset.track;
    document.querySelectorAll("#track-tabs button").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
    reset();
  }));
  ["#f-feature", "#f-level", "#f-status"].forEach((id) => $(id).addEventListener("change", reset));
  $("#more-tasks").addEventListener("click", () => { shown += PAGE; renderTasks(); });

  fetch("/data/tasks.json")
    .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
    .then((d) => {
      board = d;
      $("#f-feature").insertAdjacentHTML("beforeend", board.features.map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join(""));
      renderStats(); renderFeatures(); renderTasks();
    })
    .catch(() => {
      $("#task-list").innerHTML = `<li class="empty">The task board didn't load. Refresh, or read <a href="${repo}/blob/main/tasks.json">tasks.json</a> on GitHub.</li>`;
      $("#features-grid").innerHTML = "";
    });
}
