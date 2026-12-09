// Scores CleanProof's decisions against 20 hand-labelled scenarios and writes tests/results.json for the site.
import * as E from "../assets/engine.js";
import { readFileSync, writeFileSync } from "node:fs";
const S = JSON.parse(readFileSync(new URL("./scenarios.json", import.meta.url)));
const learned = { focus: S.focus_context.map((label) => ({ label })), damage: [] };
const rows = S.cases.map((c) => {
  let got;
  if (c.tool === "classify_need") got = E.classifyNeed(c.input, learned).need;
  else if (c.tool === "extract_outcome") { const r = E.analyseVisit({ category: c.category, notes: c.notes, ticks: {} }); got = Object.fromEntries(Object.keys(c.expected).map((k) => [k, r.findings.find((f) => f.area === k)?.outcome || "none"])); }
  else if (c.tool === "extra_items") got = E.extraMissedItems(c.notes, c.category).map((x) => x.id);
  else if (c.tool === "suggest_next") got = E.suggestNext(c.findings.map((o) => ({ outcome: o }))).days;
  const pass = JSON.stringify(got) === JSON.stringify(c.expected);
  return { id: c.id, tool: c.tool, expected: c.expected, got, pass };
});
const passed = rows.filter((r) => r.pass).length;
const byTool = {};
for (const r of rows) { const t = (byTool[r.tool] ||= { passed: 0, total: 0 }); t.total++; if (r.pass) t.passed++; }
const out = { run_at: new Date().toISOString(), passed, total: rows.length, by_tool: byTool, failures: rows.filter((r) => !r.pass) };
writeFileSync(new URL("./results.json", import.meta.url), JSON.stringify(out, null, 2));
console.log(`Scenarios: ${passed}/${rows.length} correct`, JSON.stringify(byTool));
rows.filter((r) => !r.pass).forEach((r) => console.log("MISS", r.id, "expected", JSON.stringify(r.expected), "got", JSON.stringify(r.got)));
if (passed / rows.length < 0.9) { console.error("Below the 90% target from the spec"); process.exit(1); }
