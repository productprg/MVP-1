// End-to-end check in a real browser: full customer flow + the in-browser AI model.
const { chromium } = require("playwright");
const assert = require("node:assert");
const URL = process.env.URL || "http://localhost:8000/";
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(URL);
  await p.click("[data-consent=yes]");
  await p.click("[data-svc=bathroom]"); await p.click("[data-pick=standard]");
  await p.click('[data-o="Marble"]'); await p.click("#go");
  await p.click("[data-done]");
  const ids = await p.$$eval(".trow [data-st=good]", (els) => els.map((e) => e.dataset.t));
  for (const t of ids) await p.click(`[data-t="${t}"][data-st="${t === "glass" ? "missed" : "good"}"]`);
  await p.fill("#nt", "They forgot to clean the ceiling.");
  await p.waitForSelector("[data-addx=ceiling]"); await p.click("[data-addx=ceiling]");
  await p.click("#next1"); await p.click("#n2");
  await p.waitForSelector("[data-days]");
  await p.click("#n3"); await p.click('[data-star="5"]'); await p.click("#sub");
  await p.click("#see");
  const txt = await p.textContent("main");
  assert.ok(txt.includes("Personalised for you") && txt.includes("Ceiling and corners") && txt.includes("Shower glass"), "bundle shows missed tasks");
  console.log("flow ok");
  // in-browser AI model
  const out = await p.evaluate(async () => { const ai = await import("./assets/ai.js"); await ai.loadAI(); return ai.readNotesWithAI("The mirror was left dirty. The floor was spotless."); });
  console.log("AI model output", JSON.stringify(out));
  assert.equal(Object.keys(out).length, 2);
  assert.ok(errs.length === 0, errs.join("\n"));
  console.log("e2e ok"); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
