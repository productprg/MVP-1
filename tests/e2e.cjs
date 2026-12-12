// End-to-end check in a real browser: full customer flow + the in-browser AI model.
const { chromium } = require("playwright");
const assert = require("node:assert");
const URL = process.env.URL || "http://localhost:8000/";
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(URL);
  await p.waitForSelector(".done-banner");
  assert.ok((await p.textContent(".done-banner")).includes("Service completed"), "opens on the completed service");
  assert.ok(await p.$eval("#next1", (e) => e.disabled), "Next waits until every task is confirmed");
  await p.click("#allDone"); await p.click('[data-ct="glass"]');
  await p.fill("#nt", "They forgot to clean the ceiling.");
  await p.waitForSelector("[data-addx=ceiling]"); await p.click("[data-addx=ceiling]");
  await p.click("#next1");
  await p.waitForSelector("[data-days]");
  await p.click("#n3"); await p.click('[data-star="5"]'); await p.click("#sub");
  await p.click("#see");
  const txt = await p.textContent("main");
  assert.ok(txt.includes("Personalised") && txt.includes("Regular") && txt.includes("Ceiling and corners") && txt.includes("Shower glass"), "bundle shows missed tasks");
  assert.ok(await p.$("#notneeded"), "bundle offers Not needed");
  // My home: Things I noticed (no booking push)
  await p.click('[data-tab="account"]'); await p.click('[data-acct="home"]'); await p.click('[data-room="noticed"]');
  await p.click('[data-nt="Leaking tap"]'); assert.ok((await p.textContent("main")).includes("UC offers: Plumbing"), "noticed item saved");
  console.log("flow ok");
  // in-browser AI model
  const out = await p.evaluate(async () => { const ai = await import("./assets/ai.js"); await ai.loadAI(); return ai.readNotesWithAI("The mirror was left dirty. The floor was spotless."); });
  console.log("AI model output", JSON.stringify(out));
  assert.equal(Object.keys(out).length, 2);
  assert.ok(errs.length === 0, errs.join("\n"));
  console.log("e2e ok"); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
