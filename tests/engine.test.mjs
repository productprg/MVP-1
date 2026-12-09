import * as E from "../assets/engine.js";
import assert from "node:assert";
const t = (cat, notes, ticks={}, damage=null) => E.analyseVisit({category:cat, notes, ticks, damage});
let r = t("bathroom","Floor and toilet were spotless but white marks are still there on the taps and shower glass. Wall tiles were only half done. He scratched the mirror.");
console.log(JSON.stringify(r.findings.map(f=>[f.area,f.outcome,f.source])), r.summary, r.questions.map(q=>q.text));
const get=(r,a)=>r.findings.find(f=>f.area===a)?.outcome;
assert.equal(get(r,"floor"),"good"); assert.equal(get(r,"toilet"),"good");
assert.equal(get(r,"taps"),"remains"); assert.equal(get(r,"glass"),"remains");
assert.equal(get(r,"wall_tiles"),"partly"); assert.equal(get(r,"mirror"),"damage");
r = t("kitchen","Chimney was not cleaned, they said it is not included in the package. Stove was great. Cabinets inside were missed.",{stove:"good"});
console.log(JSON.stringify(r.findings.map(f=>[f.area,f.outcome])), r.questions.map(q=>q.text));
assert.equal(get(r,"chimney"),"not_in_package"); assert.equal(get(r,"stove"),"good"); assert.equal(get(r,"cabinets_in"),"missed");
r = t("sofa","Stains are still visible on the seats. Smell is fresh. The guy was in a hurry and the sofa stayed wet till night.",{seats:"good"});
console.log(JSON.stringify(r.findings.map(f=>[f.area,f.outcome])), r.questions.map(q=>q.text), r.flags.rush);
r = t("home","Fans were not clean. Floors were good. Acid used on marble left dull patches.",{},{level:"slight",area:"floors"});
console.log(JSON.stringify(r.findings.map(f=>[f.area,f.outcome])), r.summary);
const visits=[{category:"bathroom",date:"2026-09-01",record:t("bathroom","Taps had white marks still there. Floor was spotless.")},{category:"bathroom",date:"2026-10-20",record:t("bathroom","Hard water marks not removed on taps. Floor great. Exhaust fan not included in package.")}];
const L=E.learn(visits,"bathroom",{bathroom:{floor:"Marble",taps:"Shiny chrome",hard_water:"Yes"}});
const B=E.buildBrief(L,"bathroom",{occasion:"guests coming",skip:"the exhaust fan"});
console.log(E.briefText(B));
console.log("OK");
// round 2: extra items, next date, bundle
{
  const x = E.extraMissedItems("They forgot to clean the ceiling. He didnt clean the inside of the chimney and skipped the switchboard.", "kitchen");
  assert.deepEqual(x.map((i) => i.id), ["ceiling", "chimney_in", "c_switchboard"]);
  assert.equal(E.extraMissedItems("Everything was spotless", "bathroom").length, 0);
  assert.equal(E.suggestNext([{ outcome: "good" }, { outcome: "good" }]).days, 60);
  assert.equal(E.suggestNext([{ outcome: "good" }, { outcome: "good" }, { outcome: "good" }, { outcome: "good" }, { outcome: "missed" }]).days, 45);
  assert.equal(E.suggestNext([{ outcome: "missed" }, { outcome: "missed" }, { outcome: "good" }]).days, 30);
  const v = [{ category: "bathroom", date: "2026-10-01", record: E.analyseVisit({ category: "bathroom", ticks: { floor: "good", glass: "missed", exhaust: "not_in_package" }, notes: "" }) }];
  const B = E.makeBundle(E.learn(v, "bathroom", {}), "bathroom");
  assert.deepEqual(B.focus.map((f) => f.label), ["Shower glass"]);
  assert.deepEqual(B.addons.map((f) => f.label), ["Exhaust fan"]);
  assert.deepEqual(B.keep, ["Floor"]);
  const r = E.analyseVisit({ category: "bathroom", ticks: { taps: "good" }, notes: "White marks are still on the taps." });
  assert.ok(r.questions[0].text.includes("as covered"));
  console.log("OK round 2");
}
