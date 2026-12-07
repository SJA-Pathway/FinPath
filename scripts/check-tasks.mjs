// Checks tasks.json and issues.json stay valid and in sync. Run with `npm run verify`.
import { readFileSync } from "node:fs";

const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), "utf8"));
const { features, tasks } = read("tasks.json");
const issues = read("issues.json");
const LEVELS = ["good-first-issue", "intermediate", "advanced"];
const TRACKS = ["ai", "web", "content", "design"];
const LABELS = new Set(["good first issue", "difficulty:beginner", "difficulty:medium", "difficulty:hard", "ai", "web", "content", "design", "docs", "help wanted"]);
const problems = [];
const ids = new Set();
const featureIds = new Set(features.map((f) => f.id));

for (const t of tasks) {
  if (ids.has(t.id)) problems.push(`${t.id}: duplicate id`);
  ids.add(t.id);
  if (!LEVELS.includes(t.level)) problems.push(`${t.id}: unknown level ${t.level}`);
  if (!TRACKS.includes(t.track)) problems.push(`${t.id}: unknown track ${t.track}`);
  if (!featureIds.has(t.feature)) problems.push(`${t.id}: unknown feature ${t.feature}`);
  if (!["open", "done"].includes(t.status)) problems.push(`${t.id}: status must be open or done`);
  if (!/\*\*Acceptance criteria\*\*\n- /.test(t.body)) problems.push(`${t.id}: body needs an Acceptance criteria list`);
}
if (new Set(tasks.map((t) => t.title)).size !== tasks.length) problems.push("duplicate task titles");
for (const i of issues) {
  const id = i.title.match(/^\[([A-Z]+-\d+)\]/)?.[1];
  if (!ids.has(id)) problems.push(`issue "${i.title}" has no matching task`);
  for (const l of i.labels) if (!LABELS.has(l)) problems.push(`issue ${id}: label "${l}" is not allowed`);
}
if (issues.length !== tasks.length) problems.push(`${issues.length} issues for ${tasks.length} tasks`);

if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
console.log(`tasks.json OK: ${tasks.length} tasks, ${features.length} features; issues.json in sync`);
