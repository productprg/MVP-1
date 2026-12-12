// AI note-reader evaluation. Runs the REAL in-browser path: a Chromium page loads the app's own
// assets/ai.js (Transformers.js + Xenova/nli-deberta-v3-xsmall) and assets/engine.js, then reads
// every labelled note in tests/ai-eval/notes.json. Writes tests/ai-eval/results.json and RESULTS.md.
// Labels were written by the builder before the model was run; nothing is tuned on these results.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const URL = process.env.URL || "http://localhost:8000/";
const DIR = __dirname;

(async () => {
  const set = JSON.parse(fs.readFileSync(path.join(DIR, "notes.json"), "utf8"));
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto(URL + "tests/ai-eval/blank.html");
  const out = await p.evaluate(async (notes) => {
    const E = await import("/assets/engine.js");
    const ai = await import("/assets/ai.js");
    const t0 = performance.now();
    let loaded = false, loadError = null;
    try { await ai.loadAI(); loaded = true; } catch (e) { loadError = String(e.message || e); }
    const loadSeconds = Math.round((performance.now() - t0) / 100) / 10;
    const rows = [];
    for (const n of notes) {
      const clauses = E.splitClauses(n.note);
      const model = loaded ? await ai.readNotesWithAI(n.note) : null;
      const visit = { category: n.category, ticks: {}, labels: {}, notes: n.note, damage: { level: "none", area: "" } };
      const find = (rec) => rec.findings.filter((f) => f.area !== "_other").map((f) => ({ area: f.area, outcome: f.outcome, source: f.source }));
      const rules = find(E.analyseVisit(visit));
      const both = loaded ? find(E.analyseVisit(visit, { model })) : null;
      const modelOnly = model ? clauses.map((c) => ({ clause: c, top: model[c]?.outcome || null, score: model[c] ? Math.round(model[c].score * 100) / 100 : null, decided: model[c] && model[c].score >= 0.6 ? model[c].outcome : null })) : null;
      rows.push({ ...n, clauses, modelOnly, rules, both });
    }
    return { loaded, loadError, loadSeconds, rows };
  }, set.notes);
  await b.close();

  // ---- scoring ----
  const key = (f) => `${f.area}:${f.outcome}`;
  const scoreReader = (pred, exp) => {
    const P = new Set(pred.map(key)), X = new Set(exp.map(key));
    const tp = [...X].filter((k) => P.has(k)).length;
    return { tp, fn: X.size - tp, fp: [...P].filter((k) => !X.has(k)).length, exact: tp === X.size && P.size === X.size };
  };
  const agg = (name) => {
    let tp = 0, fn = 0, fp = 0, exact = 0, n = 0;
    for (const r of out.rows) { if (!r[name]) continue; const s = scoreReader(r[name], r.expected); r[name + "_score"] = s; tp += s.tp; fn += s.fn; fp += s.fp; exact += s.exact ? 1 : 0; n++; }
    return n ? { notes: n, exact_notes: exact, exact_rate: +(exact / n).toFixed(3), expected_findings: tp + fn, found: tp, missed: fn, wrong_extra: fp } : null;
  };
  // Model alone, outcome only, on single-clause notes (area is found by rules, not by the model).
  let mo = { notes: 0, correct: 0 };
  if (out.loaded) for (const r of out.rows) {
    if (r.clauses.length !== 1) continue;
    const exp = r.expected.length ? r.expected[0].outcome : null;
    const got = r.modelOnly[0].decided;
    r.modelOnly_correct = got === exp; mo.notes++; if (got === exp) mo.correct++;
  }
  mo.accuracy = mo.notes ? +(mo.correct / mo.notes).toFixed(3) : null;
  const rulesAgg = agg("rules"), bothAgg = out.loaded ? agg("both") : null;
  const byType = {};
  for (const r of out.rows) {
    const t = (byType[r.type] ||= { notes: 0, rules_exact: 0, rules_plus_model_exact: 0 });
    t.notes++; if (r.rules_score?.exact) t.rules_exact++; if (r.both_score?.exact) t.rules_plus_model_exact++;
  }
  const summary = {
    run_at: new Date().toISOString(),
    model: "Xenova/nli-deberta-v3-xsmall (q8) via @huggingface/transformers 4.3.2, in headless Chromium",
    labelled_by: "builder, before the model was run (not blind, not customer-written)",
    model_loaded: out.loaded, load_error: out.loadError, load_seconds: out.loadSeconds,
    total_notes: out.rows.length,
    rules_only: rulesAgg,
    rules_plus_model: bothAgg,
    model_alone_outcome_single_clause: out.loaded ? mo : null,
    by_type: byType,
  };
  fs.writeFileSync(path.join(DIR, "results.json"), JSON.stringify({ summary, notes: out.rows }, null, 2));

  const fmt = (fs_) => fs_ ? fs_.map((f) => `${f.area}:${f.outcome}`).join(", ") || "(nothing)" : "n/a";
  let md = `# AI note-reader evaluation\n\nRun: ${summary.run_at}\nModel: ${summary.model}\nLabels: ${summary.labelled_by}\n\n`;
  md += `- Model loaded: **${out.loaded ? "yes" : "NO"}**${out.loaded ? ` in ${out.loadSeconds} s (cold download on the runner)` : ` (${out.loadError})`}\n`;
  md += `- Notes: ${summary.total_notes}\n`;
  const line = (n, s) => s ? `- ${n}: **${s.exact_notes}/${s.notes} notes exactly right** (${Math.round(s.exact_rate * 100)}%); expected findings found ${s.found}/${s.expected_findings}; wrong extra findings ${s.wrong_extra}\n` : `- ${n}: n/a\n`;
  md += line("Rules only", summary.rules_only) + line("Rules + AI model (as in the app)", summary.rules_plus_model);
  md += out.loaded ? `- AI model alone (outcome, single-clause notes, 0.6 threshold): **${mo.correct}/${mo.notes}** (${Math.round(mo.accuracy * 100)}%)\n` : "";
  md += `\n## By type (exact notes)\n\n| Type | Notes | Rules only | Rules + model |\n|---|---|---|---|\n`;
  for (const [t, v] of Object.entries(byType)) md += `| ${t} | ${v.notes} | ${v.rules_exact} | ${out.loaded ? v.rules_plus_model_exact : "n/a"} |\n`;
  md += `\n## Per note\n\n| ID | Note | Expected | Rules only | Rules + model | Model alone (top label, score) |\n|---|---|---|---|---|---|\n`;
  for (const r of out.rows) md += `| ${r.id} | ${r.note.replace(/\|/g, "/")} | ${fmt(r.expected)} | ${fmt(r.rules)}${r.rules_score?.exact ? " ✓" : " ✗"} | ${r.both ? fmt(r.both) + (r.both_score?.exact ? " ✓" : " ✗") : "n/a"} | ${r.modelOnly ? r.modelOnly.map((m) => `${m.top} (${m.score})`).join("; ") : "n/a"} |\n`;
  fs.writeFileSync(path.join(DIR, "RESULTS.md"), md);
  console.log(md.split("\n## By type")[0]);
})().catch((e) => { console.error(e); process.exit(1); });
