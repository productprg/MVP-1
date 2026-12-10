import { CATEGORIES, STATUS, HOME_QUESTIONS, OUTCOME_LABEL, KIND, SECTIONS, analyseVisit, learn, buildBrief, briefText, summarise, extraMissedItems, suggestNext, makeBundle, classifyNeed, compareExpectations, NEED } from "./engine.js";
import { loadAI, readNotesWithAI, aiStatus, onAI } from "./ai.js";

// ================= state =================
const KEY = "cleanproof.v2";
const ICON = { bathroom: "🛁", kitchen: "🍳", home: "🏠", sofa: "🛋️", carpet: "🧶", mattress: "🛏️" };
const NAME = { bathroom: "Bathroom cleaning", kitchen: "Kitchen cleaning", home: "Full home cleaning", sofa: "Sofa cleaning", carpet: "Carpet cleaning", mattress: "Mattress cleaning" };
const ORDER = ["bathroom", "kitchen", "home", "sofa", "carpet", "mattress"];
const blank = () => ({ home: {}, bookings: [], consent: null, sample: false });
let S = load();
function load() { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && Array.isArray(v.bookings) ? { ...blank(), ...v } : blank(); } catch { return blank(); } }
function save() { if (S.consent !== true) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast("Phone storage is full. Remove a photo."); } }

const ui = { tab: "home", stack: [], bookSeg: "upcoming", acct: "home", acctCat: "bathroom", useAI: false };

// ================= helpers =================
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const iso = (d) => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
const today = () => iso(new Date());
const addDays = (d, n) => { const z = new Date(d + "T00:00:00"); z.setDate(z.getDate() + n); return iso(z); };
const fmt = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const fmtShort = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const daysFrom = (d) => Math.round((new Date(d + "T00:00:00") - new Date(today() + "T00:00:00")) / 864e5);
const uid = () => Math.random().toString(36).slice(2, 9);
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => (t.hidden = true), 2400); }
const taskList = (cat) => CATEGORIES[cat].areas.filter((a) => !a.extra);
const labelOf = (cat, id, b) => CATEGORIES[cat].areas.find((a) => a.id === id)?.label || b?.visit?.labels?.[id] || id;
const stars = (n) => "★".repeat(n) + "☆".repeat(5 - n);

// visits = completed bookings with feedback; the learning engine reads these
const visits = () => S.bookings.filter((b) => b.status === "done" && b.visit?.submitted && b.visit?.record).map((b) => ({ category: b.category, date: b.date, record: b.visit.record }));
const learned = (cat) => learn(visits(), cat, S.home);
const lastDone = (cat) => S.bookings.filter((b) => b.category === cat && b.status === "done" && b.visit?.submitted).sort((a, b) => b.date.localeCompare(a.date))[0];

// ================= navigation =================
$$(".bottom button").forEach((b) => (b.onclick = () => { ui.tab = b.dataset.tab; ui.stack = []; render(); $("#view").scrollTop = 0; }));
$("#back").onclick = () => { ui.stack.pop(); render(); };
$("#sideSample").onclick = () => loadSample();
const push = (name, p = {}) => { ui.stack.push({ name, ...p }); render(); $("#view").scrollTop = 0; };
const top = () => ui.stack[ui.stack.length - 1];

function render() {
  $$(".bottom button").forEach((b) => (b.dataset.tab === ui.tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  $("#sampleBadge").hidden = !S.sample;
  $("#dotB").hidden = !pending().length;
  $("#back").hidden = !ui.stack.length;
  const v = $("#view"), s = top();
  const screens = { need: screenNeed, help: screenHelp, service: screenService, book: screenBook, feedback: screenFeedback, brief: screenBrief, record: screenRecord, addPast: screenAddPast };
  if (s) screens[s.name](v, s);
  else ({ home: tabHome, bookings: tabBookings, account: tabAccount })[ui.tab](v);
  renderGuide();
}
const setTitle = (t) => ($("#title").textContent = t);

// ================= side guide: what each screen does and why =================
const GUIDE = {
  done: ["1", "Service completed", "Right after the visit, the app opens here. Every task in the package is already ticked. The customer unticks what was not done, can mark it \"Not in my package\", and types anything else under Others. The AI reads that text and offers to add missed tasks, like \"forgot the ceiling\". Photos and the damage question are optional.", "People forget the details within days. A star rating only says \"bad\". This record says exactly what was missed, so the next visit can fix it. Ticked by default keeps it to a few seconds."],
  next: ["2", "When to book next", "CleanProof sums up what it understood and asks one quick question if your ticks and note disagree. It then suggests the next booking in 30, 45 or 60 days. More missed tasks means an earlier date. A calendar reminder is one tap.", "The goal metric is a second booking within 90 days. A clear, reasoned date turns \"someday\" into a plan, without any discount."],
  rate: ["3", "Rate the professional", "The customer rates only the work that was covered. Tasks that were not covered move to the next visit instead of lowering the rating.", "A fair, scoped rating separates \"what was done\" from \"how well\". It is the customer's own feedback, not a new way to manage professionals."],
  record: ["3", "Visit record", "A clean summary: covered, partly, not covered and outside the package. It also shows what the customer wanted vs what happened, the suggested next date, and \"Have you booked again?\".", "The record is the memory between visits. \"Booked again?\" is a leftover signal for the 90-day metric that the customer reports themselves."],
  home: ["4", "Home", "Shows services, any completed service waiting for feedback, and \"Personalised for you\" bundles with their due dates.", "The bundle and its due date bring the customer back at the right time, with a reason that is about their own home."],
  need: ["4", "What brings you back?", "Before showing any paid option, one tap (or a sentence) on why the customer is here. A new need shows the bundle. Last visit's leftover goes to Help instead. \"My house help can manage\" gets no suggestion.", "Redos don't count toward the metric, and pushing a paid service for an old problem breaks trust. This is the guardrail against nudging people into services they don't need."],
  help: ["4", "No new booking needed", "The customer is told honestly that no booking is needed, or is sent to Help for last visit's leftover, with the list of what was left to copy.", "Saying \"you don't need us now\" builds the trust that brings the next real booking."],
  service: ["4", "Regular vs Personalised", "Regular is the usual package. Personalised is built from feedback on past bookings: missed tasks get extra focus at no extra cost, tasks outside the package become add-ons at the usual add-on price, and what went well is kept. Care notes come from the home details.", "The customer no longer has to explain everything again or hope it goes better this time. That is the uncertainty that stops people rebooking."],
  book: ["4", "Book", "Two to five quick questions about surfaces (marble floor, leather sofa and so on), plus \"What matters most this time?\" with up to 3 tasks. Nothing is actually booked.", "Damage stories in the data are about surfaces. Asking first means the right products. The priorities are checked after the visit."],
  bookings: ["", "Bookings", "Completed services waiting for feedback show at the top. Tap one to open the checklist again. Upcoming bookings have notes for the professional, and past ones show their record.", "Feedback stays one tap away until it is given, so the next booking can be personalised."],
  brief: ["4", "Notes for the professional", "An editable list built from home details and past visits: care notes, focus tasks, what to keep, and questions about the package. The customer can show it on their phone.", "Each professional starts with context instead of starting blind. The customer chooses what to share, and nothing is sent anywhere."],
  addPast: ["", "Add a past cleaning", "Record a real cleaning you had earlier, to test the flow on your own experience.", "Lets testers use a real task, as Part 6 asks."],
  account: ["", "Account", "Home details, what CleanProof has learned (keep, focus, care, outside package), your data controls, and About with the evidence and the AI test results.", "Everything stays on this phone, and the customer can see, change or delete it."],
};
const FLOW = [["1", "Service completed", "Untick what was not done, add others"], ["2", "Next booking", "Suggested in 30, 45 or 60 days"], ["3", "Rate", "Only the covered work"], ["4", "Book next", "Regular or Personalised from past feedback"]];
function guideKey() {
  const s = top();
  if (!s) return ui.tab;
  if (s.name === "feedback") return ["", "done", "next", "rate"][s.step];
  return s.name;
}
function renderGuide() {
  const el = $("#guide"); if (!el) return;
  const [step, title, what, why] = GUIDE[guideKey()] || GUIDE.home;
  el.innerHTML = `<ol class="flow">${FLOW.map(([n, t, d]) => `<li class="${n === step ? "on" : ""}"><b>${t}</b><span>${d}</span></li>`).join("")}</ol>
    <div class="guide-card"><span class="eyebrow">This screen</span><h3>${title}</h3><p>${what}</p><p class="why"><b>Why:</b> ${why}</p></div>`;
}

function consentBox() {
  if (S.consent !== null) return "";
  return `<div class="consent"><h3>Keep your cleaning records on this phone?</h3><p class="small">There is no server. Your answers stay in this browser and are never sent anywhere.</p>
  <div class="row"><button class="btn teal" data-consent="yes">Yes, keep them</button><button class="btn alt" data-consent="no">Only for now</button></div></div>`;
}
function bindConsent(v) { $$("[data-consent]", v).forEach((b) => (b.onclick = () => { S.consent = b.dataset.consent === "yes"; if (S.consent) save(); else localStorage.removeItem(KEY); render(); })); }

// ================= HOME =================
const pending = () => S.bookings.filter((b) => b.status === "done" && !b.visit?.submitted);
const pendingCard = (b) => `<button class="done-banner as-card" data-fb="${b.id}"><div class="tick">✓</div><div style="flex:1;text-align:left"><span class="eyebrow">Past booking · feedback pending</span><b>Service completed</b><span>${NAME[b.category]} · ${fmt(b.date)}</span></div><span class="chev">›</span></button>`;
function bindPending(v) { $$("[data-fb]", v).forEach((b) => (b.onclick = () => startFeedback(b.dataset.fb))); }

function tabHome(v) {
  setTitle("CleanProof");
  const fy = ORDER.map((c) => ({ c, L: learned(c), last: lastDone(c) })).filter((x) => x.L.visits && x.last);
  v.innerHTML = `${consentBox()}
  <div class="hero"><h1>Every clean makes the next one better</h1><p>Tell us what was covered. Your next visit is planned around your home.</p></div>
  ${pending().length ? `<div class="sec-title">Waiting for you</div>${pending().map(pendingCard).join("")}` : ""}
  ${fy.length ? `<div class="sec-title">Personalised for you</div><div class="foryou">${fy.map(({ c, L, last }) => {
    const due = last.visit.next?.date; const n = L.focus.length + L.improving.length; const a = L.scope.length;
    return `<button class="fy" data-svc="${c}"><span class="tagp">Service bundle for you</span><b>${ICON[c]} ${NAME[c]}</b>
      <span class="small">${n ? `${n} focus area${n > 1 ? "s" : ""}` : "Same as last time"}${a ? ` · ${a} add-on${a > 1 ? "s" : ""}` : ""}${L.care.length ? ` · ${L.care.length} care note${L.care.length > 1 ? "s" : ""}` : ""}</span><br>
      ${due ? `<span class="small">${daysFrom(due) >= 0 ? `Suggested around <b>${fmtShort(due)}</b>` : `Due since <b>${fmtShort(due)}</b>`}</span>` : ""}</button>`;
  }).join("")}</div>` : ""}
  ${!S.bookings.length ? `<div class="card" style="display:flex;gap:10px;align-items:center"><span style="font-size:1.6rem">👀</span><div style="flex:1"><b>See it in action</b><br><span class="small">Load a sample home with past cleanings (made up).</span></div><button class="btn amber" id="homeSample">Try</button></div>` : ""}
  <div class="sec-title">Cleaning services</div>
  <div class="tiles">${ORDER.map((c) => `<button class="tile" data-svc="${c}"><span class="ic c-${c}">${ICON[c]}</span>${CATEGORIES[c].label}</button>`).join("")}</div>`;
  bindConsent(v); bindPending(v);
  $("#homeSample") && ($("#homeSample").onclick = () => loadSample());
  $$("[data-svc]", v).forEach((b) => (b.onclick = () => openService(b.dataset.svc)));
}

// ---------- need check (before any paid suggestion) ----------
function openService(c) { learned(c).visits ? push("need", { cat: c, choice: null, text: "" }) : push("service", { cat: c }); }
const NEED_CHIPS = [["due", "Regular clean is due", "new"], ["special", "Guests, festival or moving", "new"], ["leftover", "Only last visit's leftover", "same_unresolved"], ["help", "My house help can manage", "routine"], ["look", "Just looking", "none"]];
function screenNeed(v, s) {
  const c = s.cat, L = learned(c); setTitle(NAME[c]);
  const read = s.text.trim() ? classifyNeed(s.text, L) : null;
  const need = s.choice ? NEED_CHIPS.find((x) => x[0] === s.choice)[2] : read?.need || null;
  v.innerHTML = `<div class="card"><h2>What brings you back?</h2><p class="small">So we only suggest a cleaning if you really need one.</p>
    <div class="chips" style="flex-direction:column;align-items:stretch">${NEED_CHIPS.map(([id, l]) => `<button class="chip big" data-need="${id}" aria-pressed="${s.choice === id}">${l}</button>`).join("")}</div>
    <div class="q" style="margin:12px 0 0"><label class="lab" for="nx">Or tell us in your words</label><input type="text" id="nx" maxlength="160" placeholder="e.g. Relatives are visiting next week" value="${esc(s.text)}"></div>
    ${read && !s.choice ? `<p class="small" style="margin:8px 0 0">CleanProof reads this as: <b>${NEED[read.need].label}</b></p>` : ""}</div>
    ${traceBox([["classify_need", need ? `${NEED[need].label}${read && !s.choice ? ` (words: ${read.why.slice(0, 3).join(", ")})` : " (your choice)"}` : "waiting for an answer", need ? `route → ${NEED[need].route}` : ""]])}
    <div class="sticky"><button class="btn violet block" id="go" ${need && need !== "unclear" ? "" : "disabled"}>Continue</button></div>`;
  $$("[data-need]", v).forEach((x) => (x.onclick = () => { s.choice = s.choice === x.dataset.need ? null : x.dataset.need; keepScroll(); }));
  const nx = $("#nx"); nx.oninput = () => { s.text = nx.value; clearTimeout(nx.h); nx.h = setTimeout(() => { s.choice = null; render(); const e = $("#nx"); e.focus(); e.setSelectionRange(e.value.length, e.value.length); }, 500); };
  $("#go").onclick = () => {
    const r = NEED[need].route;
    ui.stack.pop();
    if (r === "bundle") push("service", { cat: c, mixed: need === "mixed" });
    else push("help", { cat: c, need });
  };
}
function screenHelp(v, s) {
  const c = s.cat, L = learned(c), last = lastDone(c); setTitle(NAME[c]);
  const left = [...L.damage.map((f) => `${f.label}: damaged`), ...L.focus.map((f) => `${f.label}: ${OUTCOME_LABEL[f.lastOutcome].toLowerCase()}`)];
  if (s.need === "same_unresolved") {
    v.innerHTML = `<div class="note rose"><h2>This is last visit's unfinished work</h2><p style="margin:0">That isn't a new booking. Use <b>Help</b> on your ${last ? fmt(last.date) : "last"} booking in the app. Your record below lists what was left, so you can explain it quickly.</p></div>
      <div class="card"><h3>Left last time</h3>${left.length ? `<ul class="list">${left.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="empty">Nothing open in your record.</p>`}</div>
      ${traceBox([["classify_need", "Only last visit's leftover", "route → help, no paid suggestion"]])}
      <div class="sticky row"><button class="btn alt" id="cp">Copy list</button><button class="btn violet" id="hm">Done</button></div>`;
  } else {
    const due = last?.visit?.next?.date;
    v.innerHTML = `<div class="note green"><h2>${s.need === "routine" ? "Great, no booking needed" : "No booking needed right now"}</h2><p style="margin:0">Your record stays saved.${due ? ` Your next ${CATEGORIES[c].label.toLowerCase()} cleaning is suggested around <b>${fmt(due)}</b>.` : ""}</p></div>
      ${traceBox([["classify_need", NEED[s.need].label, "route → none, no paid suggestion"]])}
      <div class="sticky row"><button class="btn alt" id="anyway">See packages anyway</button><button class="btn violet" id="hm">Done</button></div>`;
  }
  $("#cp") && ($("#cp").onclick = async () => { try { await navigator.clipboard.writeText(left.join("\n")); toast("Copied."); } catch { toast("Copy is blocked here."); } });
  $("#hm").onclick = () => { ui.stack = []; ui.tab = "home"; render(); };
  $("#anyway") && ($("#anyway").onclick = () => { ui.stack.pop(); push("service", { cat: c }); });
}
function traceBox(steps) {
  return `<details class="trace"><summary>How CleanProof decided</summary><ol>${steps.map(([tool, what, out]) => `<li><code>${tool}</code> ${esc(what)}${out ? ` <span class="small">· ${esc(out)}</span>` : ""}</li>`).join("")}</ol></details>`;
}

// ---------- service page: standard vs personalised ----------
function screenService(v, s) {
  const c = s.cat; setTitle(NAME[c]);
  const L = learned(c), B = makeBundle(L, c);
  s.addons ??= Object.fromEntries(B.addons.map((a) => [a.label, true]));
  const chosenAdd = B.addons.filter((a) => s.addons[a.label]);
  v.innerHTML = `<div class="banner"><span>${ICON[c]}</span></div><h1 style="font-size:1.35rem">${NAME[c]}</h1><p class="small" style="margin-bottom:14px">✓ Each visit planned around your home &nbsp;·&nbsp; ✓ Rate only what was covered</p>
  ${s.mixed ? `<div class="note amber">You also mentioned an old issue. Please report it with <b>Help</b> on your last booking, so it is fixed there and not paid for again.</div>` : ""}
  ${L.visits ? `<div class="pkg personal"><div class="head"><h2>✨ Personalised</h2>${chosenAdd.length ? `<span class="pill-tag pt-more">Costs more</span>` : `<span class="pill-tag pt-free">Same price</span>`}</div>
    <p class="small">Based on your feedback from ${L.visits > 1 ? `your last ${L.visits} bookings` : "your last booking"}. Everything in Regular, plus:</p>
    ${B.focus.length ? `<h3>Extra focus <span class="pill-tag pt-free">No extra cost</span></h3><ul>${B.focus.map((f) => `<li>${esc(f.label)} <span class="why">· ${esc(f.why)}</span></li>`).join("")}</ul>` : ""}
    ${B.addons.length ? `<h3>Add to your package</h3>${B.addons.map((a) => `<label class="addon"><input type="checkbox" data-add="${esc(a.label)}" ${s.addons[a.label] ? "checked" : ""}> ${esc(a.label)} <span class="why">· ${esc(a.why)}</span></label>`).join("")}<p class="small">Add-ons cost the usual add-on price, shown at checkout.</p>` : ""}
    ${B.keep.length ? `<h3>Keep as before</h3><div class="tasks">${B.keep.map((k) => `<span class="task">✓ ${esc(k)}</span>`).join("")}</div>` : ""}
    ${B.care.length ? `<h3>Care for your home</h3><ul>${B.care.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
    ${traceBox([["learn", `${L.visits} saved visit${L.visits > 1 ? "s" : ""}: ${L.keep.length} kept, ${L.focus.length + L.improving.length} need focus, ${L.scope.length} outside package`], ["make_bundle", `${B.focus.length} focus (no extra cost), ${B.addons.length} add-on${B.addons.length === 1 ? "" : "s"}, ${B.care.length} care note${B.care.length === 1 ? "" : "s"}`]])}
    <button class="btn amber block" data-pick="personal">Choose personalised</button></div>` :
    `<div class="note amber">✨ After your first ${CATEGORIES[c].label.toLowerCase()} cleaning, tell us what was covered. Your next package will be personalised here.</div>`}
  <div class="pkg"><div class="head"><h2>Regular</h2><span class="pill-tag pt-slate">Usual price</span></div>
    <div class="tasks">${B.standard.map((t) => `<span class="task">${esc(t)}</span>`).join("")}</div>
    <p class="small">Typical tasks. Your actual package list is shown when you book.</p>
    <button class="btn ${L.visits ? "alt" : "teal"} block" data-pick="standard">Choose regular</button></div>`;
  $$("[data-add]", v).forEach((x) => (x.onchange = () => { s.addons[x.dataset.add] = x.checked; render(); }));
  $$("[data-pick]", v).forEach((x) => (x.onclick = () => push("book", { cat: c, pkg: x.dataset.pick, addons: x.dataset.pick === "personal" ? chosenAdd.map((a) => a.label) : [], date: addDays(today(), 2) })));
}

// ---------- book: home questions + date ----------
function screenBook(v, s) {
  const c = s.cat; setTitle("Book " + CATEGORIES[c].label.toLowerCase());
  const qs = HOME_QUESTIONS[c], ans = (S.home[c] ||= {});
  const answered = qs.filter((q) => ans[q.id]).length;
  v.innerHTML = `<div class="card"><h2>About your home</h2><p class="small">So the professional knows what is safe for your surfaces.${answered === qs.length ? " Saved from last time." : ""}</p>
    ${qs.map((q) => `<div class="q"><span class="lab">${q.q}</span><div class="chips">${q.opts.map((o) => `<button class="chip" data-q="${q.id}" data-o="${esc(o)}" aria-pressed="${ans[q.id] === o}">${o}</button>`).join("")}</div></div>`).join("")}
    <div class="q"><label class="lab" for="hn">Anything the professional should know? (optional)</label><input type="text" id="hn" maxlength="160" placeholder="e.g. Please don't move the plants" value="${esc(ans._note || "")}"></div></div>
  <div class="card"><h2>What matters most this time?</h2><p class="small">Pick up to 3. We'll check these after the visit.</p>
    <div class="chips">${prioOpts(c, s).map((a) => `<button class="chip" data-pr="${a.id}" aria-pressed="${(s.prio ||= []).includes(a.id)}">${esc(a.label)}</button>`).join("")}</div></div>
  <div class="card"><div class="q"><label class="lab" for="bd">Date</label><input type="date" id="bd" min="${today()}" value="${s.date}"></div>
    <p class="small" style="margin:0">${s.pkg === "personal" ? `✨ Personalised package${s.addons.length ? ` + ${s.addons.length} add-on${s.addons.length > 1 ? "s" : ""}` : ""}` : "Regular package"}</p></div>
  <div class="sticky"><button class="btn teal block" id="go">Book (demo)</button><p class="small" style="text-align:center;margin:6px 0 0">Demo only. Nothing is booked or sent.</p></div>`;
  $$("[data-q]", v).forEach((b) => (b.onclick = () => { ans._note = $("#hn").value.trim(); ans[b.dataset.q] = ans[b.dataset.q] === b.dataset.o ? undefined : b.dataset.o; if (!ans[b.dataset.q]) delete ans[b.dataset.q]; save(); render(); }));
  $("#hn").onchange = (e) => { ans._note = e.target.value.trim(); save(); };
  $$("[data-pr]", v).forEach((x) => (x.onclick = () => { ans._note = $("#hn").value.trim(); const id = x.dataset.pr; s.prio = s.prio.includes(id) ? s.prio.filter((y) => y !== id) : s.prio.length < 3 ? [...s.prio, id] : (toast("Up to 3, please."), s.prio); keepScroll(); }));
  $("#bd").onchange = (e) => { s.date = e.target.value && e.target.value >= today() ? e.target.value : today(); };
  $("#go").onclick = () => {
    ans._note = $("#hn").value.trim();
    const b = { id: uid(), category: c, date: s.date, status: "upcoming", pkg: s.pkg, addons: s.addons, priorities: s.prio || [], created: today() };
    b.brief = makeBrief(c, b);
    S.bookings.push(b); save();
    ui.tab = "bookings"; ui.bookSeg = "upcoming"; ui.stack = []; render(); toast("Booked (demo).");
  };
}
function prioOpts(c, s) {
  const L = learned(c);
  const extra = [...L.focus, ...L.improving].map((f) => ({ id: f.area, label: f.label }));
  const base = taskList(c).map((a) => ({ id: a.id, label: a.label }));
  const add = (s.addons || []).map((l) => CATEGORIES[c].areas.find((a) => a.label === l)).filter(Boolean).map((a) => ({ id: a.id, label: a.label }));
  const seen = new Set(); return [...extra, ...add, ...base].filter((x) => !seen.has(x.id) && seen.add(x.id));
}
function makeBrief(c, b) {
  const br = buildBrief(learned(c), c, { today: today() });
  if (b.priorities?.length) br.items.unshift({ id: "pr" + uid(), section: "about", text: `Most important to me today: ${b.priorities.map((id) => labelOf(c, id, b).toLowerCase()).join(", ")}.`, why: "You picked these", on: true });
  if (b.addons?.length) br.items.unshift({ id: "add" + uid(), section: "about", text: `Added to this booking: ${b.addons.join(", ").toLowerCase()}.`, why: "You chose these add-ons", on: true });
  const note = S.home[c]?._note; if (note) br.items.push({ id: "hn" + uid(), section: "pref", text: note, why: "Your home note", on: true });
  return br;
}

// ================= BOOKINGS =================
function tabBookings(v) {
  setTitle("Bookings");
  const up = S.bookings.filter((b) => b.status === "upcoming").sort((a, b) => a.date.localeCompare(b.date));
  const past = S.bookings.filter((b) => b.status === "done").sort((a, b) => b.date.localeCompare(a.date));
  const seg = ui.bookSeg;
  const pastCard = (b) => {
    if (!b.visit?.submitted) return "";
    const r = b.visit.record; const cov = r.findings.filter((f) => f.outcome === "good").length; const tot = r.findings.filter((f) => f.outcome !== "not_in_package").length;
    return `<div class="card"><div class="bk"><span class="ic c-${b.category}">${ICON[b.category]}</span><div class="info"><b>${NAME[b.category]}</b><span class="small">${fmt(b.date)}</span><br>
      <span class="pill-tag ${cov === tot ? "pt-free" : "pt-amber"}">${cov} of ${tot} covered</span> ${b.visit.rating?.stars ? `<span class="stars">${stars(b.visit.rating.stars)}</span>` : ""}
      ${b.visit.next ? `<br><span class="small">Next suggested: ${fmt(b.visit.next.date)}</span>` : ""}
      ${b.visit.followup ? `<br><span class="small">Booked again: ${FOLLOW.find((x) => x[0] === b.visit.followup.answer)[1].toLowerCase()}</span>` : ""}</div></div>
      <div class="row" style="margin-top:10px"><button class="btn alt" data-rec="${b.id}">View record</button><button class="btn teal" data-again="${b.category}">Book again</button></div></div>`;
  };
  v.innerHTML = `${consentBox()}${pending().map(pendingCard).join("")}<div class="seg"><button data-seg="upcoming" aria-pressed="${seg === "upcoming"}">Upcoming (${up.length})</button><button data-seg="past" aria-pressed="${seg === "past"}">Past (${past.length})</button></div>
  ${seg === "upcoming" ? (up.length ? up.map((b) => `<div class="card"><div class="bk"><span class="ic c-${b.category}">${ICON[b.category]}</span><div class="info"><b>${NAME[b.category]}</b><span class="small">${fmt(b.date)} · ${b.pkg === "personal" ? "✨ Personalised" : "Regular"}${b.addons?.length ? ` + ${b.addons.length} add-on${b.addons.length > 1 ? "s" : ""}` : ""}</span></div></div>
      <div class="row" style="margin-top:10px"><button class="btn blue" data-brief="${b.id}">Notes for professional</button><button class="btn alt" data-done="${b.id}">Mark done</button></div>
      <button class="x" style="margin-top:8px" data-cancel="${b.id}">Remove</button></div>`).join("") : `<p class="empty" style="margin:10px 2px 14px">No upcoming cleanings.</p><button class="btn teal block" data-tohome>Book a cleaning</button>`)
  : `${past.map(pastCard).join("") || (pending().length ? "" : `<p class="empty" style="margin:10px 2px 14px">No past cleanings yet.</p>`)}<button class="btn alt block" data-addpast>+ Add a past cleaning</button>`}`;
  bindConsent(v); bindPending(v);
  $$("[data-seg]", v).forEach((b) => (b.onclick = () => { ui.bookSeg = b.dataset.seg; render(); }));
  $$("[data-brief]", v).forEach((b) => (b.onclick = () => push("brief", { id: b.dataset.brief, pro: false })));
  $$("[data-done]", v).forEach((b) => (b.onclick = () => { const k = S.bookings.find((x) => x.id === b.dataset.done); k.status = "done"; if (k.date > today()) k.date = today(); save(); startFeedback(k.id); }));
  $$("[data-cancel]", v).forEach((b) => (b.onclick = () => { S.bookings = S.bookings.filter((x) => x.id !== b.dataset.cancel); save(); render(); }));
  $$("[data-rec]", v).forEach((b) => (b.onclick = () => push("record", { id: b.dataset.rec })));
  $$("[data-again]", v).forEach((b) => (b.onclick = () => { ui.tab = "home"; ui.stack = []; openService(b.dataset.again); }));
  $("[data-addpast]", v) && ($("[data-addpast]", v).onclick = () => push("addPast", { cat: "bathroom", date: addDays(today(), -7) }));
  $("[data-tohome]", v) && ($("[data-tohome]", v).onclick = () => { ui.tab = "home"; render(); });
}
function screenAddPast(v, s) {
  setTitle("Add a past cleaning");
  v.innerHTML = `<div class="card"><div class="q"><span class="lab">Which cleaning?</span><div class="chips">${ORDER.map((c) => `<button class="chip" data-c="${c}" aria-pressed="${s.cat === c}">${ICON[c]} ${CATEGORIES[c].label}</button>`).join("")}</div></div>
  <div class="q"><label class="lab" for="pd">When was it done?</label><input type="date" id="pd" max="${today()}" value="${s.date}"></div></div>
  <div class="sticky"><button class="btn violet block" id="go">Next</button></div>`;
  $$("[data-c]", v).forEach((b) => (b.onclick = () => { s.cat = b.dataset.c; render(); }));
  $("#pd").onchange = (e) => { s.date = e.target.value && e.target.value <= today() ? e.target.value : today(); };
  $("#go").onclick = () => { const b = { id: uid(), category: s.cat, date: s.date, status: "done", pkg: "standard", addons: [], created: today() }; S.bookings.push(b); save(); ui.stack.pop(); startFeedback(b.id); };
}

// ================= FEEDBACK FLOW =================
const FSTEPS = ["What was covered", "Next booking", "Rate"];
function startFeedback(id) {
  const b = S.bookings.find((x) => x.id === id);
  const tasks = taskList(b.category).map((a) => a.id);
  (b.addons || []).forEach((lab) => { const a = CATEGORIES[b.category].areas.find((x) => x.label === lab); if (a && !tasks.includes(a.id)) tasks.push(a.id); });
  b.visit ||= { tasks, ticks: Object.fromEntries(tasks.map((t) => [t, "good"])), labels: {}, added: [], damage: { level: "none", area: "" }, notes: "", photos: {}, record: null, next: null, rating: null, submitted: false };
  push("feedback", { id, step: 1 });
}
function screenFeedback(v, s) {
  const b = S.bookings.find((x) => x.id === s.id); if (!b) { ui.stack.pop(); return render(); }
  const f = b.visit, c = b.category;
  setTitle(CATEGORIES[c].label + " · " + fmtShort(b.date));
  const head = `<div class="stepname">Step ${s.step} of 3 · ${FSTEPS[s.step - 1]}</div><div class="progress"><span style="width:${(s.step * 100) / 3}%"></span></div>`;
  if (s.step === 1) {
    const all = [...f.tasks, ...f.added];
    v.innerHTML = `<div class="done-banner"><div class="tick">✓</div><div><b>Service completed</b><span>${NAME[c]} · ${fmt(b.date)}</span></div></div>
      ${b.demo ? `<div class="chips demo-row"><span class="small" style="align-self:center;white-space:nowrap">Demo. Try another:</span>${ORDER.filter((k) => k !== c).map((k) => `<button class="chip" data-demo="${k}">${ICON[k]} ${CATEGORIES[k].label}</button>`).join("")}</div>` : ""}
      ${head}
      <div class="card"><h2>What was covered?</h2><p class="small">Everything is ticked. Untick what was not done.</p>
      ${all.map((t) => { const on = f.ticks[t] === "good" || f.ticks[t] === "partly"; return `<div class="crow ${on ? "" : "off"}"><label><input type="checkbox" data-cb="${t}" ${on ? "checked" : ""}> <span>${esc(labelOf(c, t, b))}</span>${f.added.includes(t) ? `<span class="new-tag">added</span>` : ""}</label>
        ${on ? "" : `<div class="mini-row"><button class="mini" data-nip="${t}" aria-pressed="${f.ticks[t] === "not_in_package"}">Not in my package</button>${f.added.includes(t) ? `<button class="x" data-rm="${t}">remove</button>` : ""}</div>`}</div>`; }).join("")}</div>
      <div class="card"><div class="q"><label class="lab" for="nt">Others (optional)</label><textarea id="nt" maxlength="1000" placeholder="e.g. They forgot to clean the ceiling. Floor was spotless.">${esc(f.notes)}</textarea></div>
      <div id="aiAdd"></div>
      <div class="q"><span class="lab">Before and after photos (optional)</span><div class="photos small-ph">${["before", "after"].map((k) => `<div class="slot">${f.photos[k] ? `<div><img src="${f.photos[k]}" alt="${k} photo"><button class="x" data-px="${k}">Remove</button></div>` : `<label>📷 Add ${k}<input type="file" accept="image/*" data-ph="${k}" hidden></label>`}</div>`).join("")}</div></div>
      <div class="q" style="margin:0"><span class="lab">Was anything damaged?</span><div class="chips">${[["none", "No", "good"], ["slight", "Slight", "mid"], ["serious", "Serious", "bad"]].map(([id, l, t]) => `<button class="chip ${t}" data-dmg="${id}" aria-pressed="${f.damage.level === id}">${l}</button>`).join("")}</div>
      ${f.damage.level !== "none" ? `<select id="da" style="margin-top:8px"><option value="">Which part?</option>${all.map((t) => `<option value="${t}" ${f.damage.area === t ? "selected" : ""}>${esc(labelOf(c, t, b))}</option>`).join("")}</select>${f.damage.level === "serious" ? `<p class="small" style="margin:8px 0 0">For serious damage, please also report it using Help on this booking in the app.</p>` : ""}` : ""}</div></div>
      <div class="sticky"><button class="btn violet block" id="next1">Next</button></div>`;
    const nt = $("#nt");
    const scan = () => {
      f.notes = nt.value;
      const found = extraMissedItems(f.notes, c).filter((x) => !all.includes(x.id));
      $("#aiAdd").innerHTML = found.length ? `<div class="ask"><p>From your note, these were not cleaned. Add them?</p><div class="chips">${found.map((x) => `<button class="chip" data-addx="${x.id}" data-l="${esc(x.label)}">+ ${esc(x.label)}</button>`).join("")}</div></div>` : "";
      $$("[data-addx]").forEach((x) => (x.onclick = () => { f.added.push(x.dataset.addx); f.labels[x.dataset.addx] = x.dataset.l; f.ticks[x.dataset.addx] = "missed"; f.record = null; save(); keepScroll(); }));
    };
    nt.oninput = () => { clearTimeout(scan.h); scan.h = setTimeout(scan, 300); };
    scan();
    const keep = () => { f.notes = nt.value; f.record = null; save(); keepScroll(); };
    $$("[data-cb]", v).forEach((x) => (x.onchange = () => { f.ticks[x.dataset.cb] = x.checked ? "good" : "missed"; keep(); }));
    $$("[data-nip]", v).forEach((x) => (x.onclick = () => { const t = x.dataset.nip; f.ticks[t] = f.ticks[t] === "not_in_package" ? "missed" : "not_in_package"; keep(); }));
    $$("[data-rm]", v).forEach((x) => (x.onclick = () => { f.added = f.added.filter((t) => t !== x.dataset.rm); delete f.ticks[x.dataset.rm]; keep(); }));
    $$("[data-dmg]", v).forEach((x) => (x.onclick = () => { f.damage.level = x.dataset.dmg; if (x.dataset.dmg === "none") f.damage.area = ""; keep(); }));
    $$("[data-ph]", v).forEach((x) => (x.onchange = () => { f.notes = nt.value; photoIn(x.files[0], (d) => { f.photos[x.dataset.ph] = d; save(); keepScroll(); }); }));
    $$("[data-px]", v).forEach((x) => (x.onclick = () => { delete f.photos[x.dataset.px]; keep(); }));
    $$("[data-demo]", v).forEach((x) => (x.onclick = () => { b.category = x.dataset.demo; b.visit = null; ui.stack.pop(); startFeedback(b.id); }));
    $("#da") && ($("#da").onchange = (e) => { f.damage.area = e.target.value; f.record = null; });
    $("#next1").onclick = async () => {
      f.notes = nt.value;
      if (f.damage.level !== "none" && !f.damage.area) { toast("Choose which part was damaged."); return; }
      if (!f.record) await runAnalysis(b);
      s.step = 2; save(); render(); $("#view").scrollTop = 0;
    };
  } else if (s.step === 2) {
    if (!f.record) { v.innerHTML = head + `<p class="small">Reading…</p>`; runAnalysis(b).then(render); return; }
    const r = f.record, sug = suggestNext(r.findings);
    f.next ||= { days: sug.days, date: addDays(b.date, sug.days) };
    const ai = aiStatus();
    const opts = ["good", "partly", "missed", "remains", "not_in_package", "damage"];
    v.innerHTML = `${head}<div class="ai-box"><h3>What we understood</h3><ul>${r.summary.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <p class="small" style="margin:8px 0 0">${r.usedModel ? "Read by rules and the AI model on this phone." : "Read by CleanProof's rules."} ${ai.state !== "ready" ? `<button class="x" id="loadAI" style="color:var(--violet)">${ai.state === "loading" ? `AI model ${ai.pct}%…` : "Read with the AI model too"}</button>` : ""}</p></div>
      ${expectBox(b)}
      ${r.questions.map((q, i) => r.answered?.[i] ? "" : `<div class="ask"><p>${esc(q.text)}</p><div class="chips">${q.options.map((o, j) => `<button class="chip" data-ans="${i}" data-j="${j}">${esc(o)}</button>`).join("")}</div></div>`).join("")}
      <details class="card"><summary><b>Your record</b> <span class="small">· ${r.findings.length} tasks, open to check</span></summary><div style="margin-top:10px">${r.findings.map((x, i) => `<div class="find o-${x.outcome}"><span>${esc(x.label)}${/note|AI/.test(x.source) ? `<span class="src">from note</span>` : ""}</span><select data-fix="${i}" aria-label="Result for ${esc(x.label)}">${opts.map((o) => `<option value="${o}" ${o === x.outcome ? "selected" : ""}>${OUTCOME_LABEL[o]}</option>`).join("")}</select></div>`).join("")}</div></details>
      <div class="card"><h2>When should you book next?</h2><p class="small">${esc(sug.reason)}</p>
      <div class="days">${[30, 45, 60].map((d) => `<button data-days="${d}" aria-pressed="${f.next.days === d}"><span class="sug">${d === sug.days ? "Suggested" : "&nbsp;"}</span><b>${d}</b><span>days · ${fmtShort(addDays(b.date, d))}</span></button>`).join("")}</div>
      <button class="x" id="ics" style="color:var(--blue)">Add a reminder to my calendar</button></div>
      ${traceBox(visitTrace(b, sug))}
      <div class="sticky row"><button class="btn alt" id="b3">Back</button><button class="btn violet" id="n3">Next</button></div>`;
    $$("[data-days]", v).forEach((x) => (x.onclick = () => { f.next = { days: +x.dataset.days, date: addDays(b.date, +x.dataset.days) }; save(); keepScroll(); }));
    $$("[data-fix]", v).forEach((x) => (x.onchange = () => { const it = r.findings[+x.dataset.fix]; it.outcome = x.value; it.kind = KIND[x.value]; it.source = "you"; r.summary = summarise(r.findings, r.flags); f.next = null; save(); keepScroll(); }));
    $$("[data-ans]", v).forEach((x) => (x.onclick = () => answerQ(b, +x.dataset.ans, +x.dataset.j)));
    $("#loadAI") && ($("#loadAI").onclick = () => { ui.useAI = true; loadAI().then(async () => { await runAnalysis(b); toast("Read again with the AI model."); render(); }).catch(() => { ui.useAI = false; toast("The AI model could not load here. Rules still work."); render(); }); render(); });
    $("#ics").onclick = () => ics(b);
    $("#b3").onclick = () => { s.step = 1; render(); };
    $("#n3").onclick = () => { s.step = 3; render(); $("#view").scrollTop = 0; };
  } else {
    const r = f.record; const covered = r.findings.filter((x) => x.outcome === "good" || x.outcome === "partly");
    f.rating ||= { stars: 0, tags: [] };
    const TAGS = ["On time", "Careful with surfaces", "Polite", "Thorough", "Explained the work"];
    v.innerHTML = `${head}<div class="card"><h2>Rate the professional</h2><p class="small">Only for the work that was covered:</p>
      <div class="tasks">${covered.length ? covered.map((x) => `<span class="task">${x.outcome === "good" ? "✓" : "◐"} ${esc(x.label)}</span>`).join("") : `<span class="small">No task was covered.</span>`}</div>
      <div class="starpick">${[1, 2, 3, 4, 5].map((n) => `<button data-star="${n}" class="${n <= f.rating.stars ? "on" : ""}" aria-label="${n} star${n > 1 ? "s" : ""}">★</button>`).join("")}</div>
      <div class="chips" style="justify-content:center">${TAGS.map((t) => `<button class="chip" data-tag="${t}" aria-pressed="${f.rating.tags.includes(t)}">${t}</button>`).join("")}</div>
      <p class="small" style="margin-top:12px">Tasks that were not covered move to your next visit instead of lowering this rating.</p></div>
      <div class="sticky row"><button class="btn alt" id="b4">Back</button><button class="btn teal" id="sub" ${f.rating.stars ? "" : "disabled"}>Submit</button></div>`;
    $$("[data-star]", v).forEach((x) => (x.onclick = () => { f.rating.stars = +x.dataset.star; render(); }));
    $$("[data-tag]", v).forEach((x) => (x.onclick = () => { const t = x.dataset.tag; f.rating.tags = f.rating.tags.includes(t) ? f.rating.tags.filter((y) => y !== t) : [...f.rating.tags, t]; render(); }));
    $("#b4").onclick = () => { s.step = 2; render(); };
    $("#sub").onclick = () => { f.submitted = true; S.bookings.filter((x) => x.status === "upcoming" && x.category === c).forEach((x) => (x.brief = makeBrief(c, x))); save(); ui.stack = [{ name: "record", id: b.id, fresh: true }]; render(); $("#view").scrollTop = 0; };
  }
}
function expectBox(b) {
  const ex = compareExpectations(b.priorities || [], b.visit.record.findings, b.visit.labels);
  if (!ex.length) return "";
  const met = ex.filter((e) => e.met).length;
  return `<div class="card"><h3>What you wanted vs what happened <span class="pill-tag ${met === ex.length ? "pt-free" : "pt-amber"}">${met} of ${ex.length} met</span></h3>${ex.map((e) => `<div class="find o-${e.outcome}"><span>${esc(e.label)}</span><span class="small">${OUTCOME_LABEL[e.outcome]}</span></div>`).join("")}</div>`;
}
function visitTrace(b, sug) {
  const f = b.visit, r = f.record, n = (o) => r.findings.filter((x) => o.includes(x.outcome)).length;
  const fromNotes = r.findings.filter((x) => /note|AI/.test(x.source)).length;
  const steps = [["extract_outcome", `${Object.keys(f.ticks).length} ticks${f.notes.trim() ? " + your note" : ""} read by rules${r.usedModel ? " and the AI model" : ""}`, `${n(["good"])} covered, ${n(["partly", "remains"])} partly, ${n(["missed", "damage"])} not covered, ${n(["not_in_package"])} outside package`]];
  if (f.added.length) steps.push(["find_extra_tasks", `from your note: ${f.added.map((t) => labelOf(b.category, t, b)).join(", ")}`, "added as not covered"]);
  if (fromNotes) steps.push(["read_notes", `${fromNotes} task${fromNotes > 1 ? "s" : ""} also mentioned in your note`]);
  steps.push(["check_conflicts", r.questions.length ? `${r.questions.length} question${r.questions.length > 1 ? "s" : ""} where ticks and note disagree` : "ticks and note agree"]);
  if (b.priorities?.length) { const ex = compareExpectations(b.priorities, r.findings, f.labels); steps.push(["compare_expectations", `${ex.filter((e) => e.met).length} of ${ex.length} priorities met`]); }
  steps.push(["suggest_next", `${sug.days} days`, sug.reason]);
  return steps;
}
function keepScroll() { const y = $("#view").scrollTop; render(); $("#view").scrollTop = y; }
async function runAnalysis(b) {
  const f = b.visit;
  const visit = { category: b.category, ticks: f.ticks, labels: f.labels, notes: f.notes, damage: { ...f.damage } };
  let model = null;
  if (ui.useAI && aiStatus().state === "ready" && f.notes.trim()) { try { model = await readNotesWithAI(f.notes); } catch { model = null; } }
  f.record = analyseVisit(visit, { model });
  f.record.findings.forEach((x) => { if (f.labels[x.area]) x.label = f.labels[x.area]; });
  f.record.summary = summarise(f.record.findings, f.record.flags);
  f.record.answered = {}; f.record.usedModel = !!model; f.next = null;
  save();
}
function answerQ(b, i, j) {
  const r = b.visit.record, q = r.questions[i];
  r.answered[i] = q.options[j];
  if (q.area) { const x = r.findings.find((y) => y.area === q.area); if (x && q.map[j] !== "unsure_scope") { x.outcome = q.map[j]; x.kind = KIND[q.map[j]]; x.source = "you"; } }
  else if (q.outcome) { const area = q.map[j]; const x = r.findings.find((y) => y.area === area); if (x) { x.outcome = q.outcome; x.kind = KIND[q.outcome]; x.source = "you"; } else r.findings.push({ area, label: labelOf(b.category, area, b), outcome: q.outcome, kind: KIND[q.outcome], source: "you", quotes: [], why: [] }); }
  r.summary = summarise(r.findings, r.flags); b.visit.next = null; save(); keepScroll();
}
function photoIn(file, cb) {
  if (!file || !file.type.startsWith("image/")) return toast("Please choose a photo.");
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => { const k = Math.min(1, 480 / Math.max(img.width, img.height)); const cv = document.createElement("canvas"); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); cb(cv.toDataURL("image/jpeg", 0.6)); };
  img.onerror = () => toast("That photo could not be opened.");
  img.src = url;
}
function ics(b) {
  const d = b.visit.next.date.replace(/-/g, "");
  const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CleanProof//EN", "BEGIN:VEVENT", `UID:${b.id}-${d}@cleanproof`, `DTSTAMP:${today().replace(/-/g, "")}T000000Z`, `DTSTART;VALUE=DATE:${d}`, `SUMMARY:${NAME[b.category]} due`, "DESCRIPTION:Open CleanProof to see your personalised package.", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  download(`cleanproof-${b.category}-${b.visit.next.date}.ics`, body, "text/calendar");
}
function download(name, data, type) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }

// ---------- saved record ----------
const FOLLOW = [["uc", "Yes, on the app"], ["elsewhere", "Yes, someone else"], ["not_yet", "Not yet"]];
function screenRecord(v, s) {
  const b = S.bookings.find((x) => x.id === s.id); if (!b) { ui.stack = []; return render(); }
  const f = b.visit, r = f.record, c = b.category; setTitle(s.fresh ? "Thank you" : "Visit record");
  const B = makeBundle(learned(c), c);
  const groups = [["Covered", (x) => x.outcome === "good", "pt-free"], ["Partly", (x) => x.outcome === "partly" || x.outcome === "remains", "pt-amber"], ["Not covered", (x) => x.outcome === "missed" || x.outcome === "damage", "pt-more"], ["Not in package", (x) => x.outcome === "not_in_package", "pt-blue"]];
  v.innerHTML = `${s.fresh ? `<div class="done-hero"><div class="big">✓</div><h1>Thanks! Your next visit is personalised</h1><p class="muted">${B.focus.length ? `${B.focus.length} focus area${B.focus.length > 1 ? "s" : ""}` : "Same standard as this time"}${B.addons.length ? ` and ${B.addons.length} suggested add-on${B.addons.length > 1 ? "s" : ""}` : ""}, saved for your next ${CATEGORIES[c].label.toLowerCase()} cleaning.</p></div>` : ""}
  <div class="card"><div class="bk"><span class="ic c-${c}">${ICON[c]}</span><div class="info"><b>${NAME[c]}</b><span class="small">${fmt(b.date)}${f.rating?.stars ? ` · <span class="stars">${stars(f.rating.stars)}</span>` : ""}</span></div></div></div>
  ${groups.map(([t, fn, cls]) => { const xs = r.findings.filter(fn); return xs.length ? `<div class="card"><h3><span class="pill-tag ${cls}">${t}</span> <span class="small">${xs.length}</span></h3><div class="tasks">${xs.map((x) => `<span class="task">${esc(x.label)}${x.outcome === "damage" ? " · damaged" : x.outcome === "remains" ? " · marks remain" : ""}</span>`).join("")}</div></div>` : ""; }).join("")}
  ${f.photos?.before || f.photos?.after ? `<div class="photos" style="margin-bottom:12px">${["before", "after"].map((k) => f.photos[k] ? `<div class="slot"><div><img src="${f.photos[k]}" alt="${k} photo"><span class="small">${k}</span></div></div>` : "").join("")}</div>` : ""}
  ${expectBox(b)}
  ${f.next ? `<div class="note green">Next ${CATEGORIES[c].label.toLowerCase()} cleaning suggested around <b>${fmt(f.next.date)}</b> (${f.next.days} days).</div>` : ""}
  ${!s.fresh ? `<div class="card"><h3>Since this visit, have you booked any home service?</h3><div class="chips">${FOLLOW.map(([id, l]) => `<button class="chip" data-fu="${id}" aria-pressed="${f.followup?.answer === id}">${l}</button>`).join("")}</div>${f.followup ? `<p class="small" style="margin:8px 0 0">Answered ${fmt(f.followup.date)} · ${daysFrom(f.followup.date) - daysFrom(b.date)} days after this visit</p>` : ""}</div>` : ""}
  ${traceBox(visitTrace(b, suggestNext(r.findings)))}
  <div class="row"><button class="btn amber" id="see">See my bundle</button>${s.fresh ? `<button class="btn alt" id="home">Home</button>` : `<button class="btn alt" id="edit">Edit</button>`}</div>
  ${!s.fresh ? `<button class="x" id="del" style="margin-top:12px">Delete this booking</button>` : ""}`;
  $$("[data-fu]", v).forEach((x) => (x.onclick = () => { f.followup = { answer: x.dataset.fu, date: today() }; save(); keepScroll(); }));
  $("#see").onclick = () => { ui.tab = "home"; ui.stack = [{ name: "service", cat: c }]; render(); $("#view").scrollTop = 0; };
  $("#home") && ($("#home").onclick = () => { ui.tab = "home"; ui.stack = []; render(); });
  $("#edit") && ($("#edit").onclick = () => { f.submitted = false; ui.stack = []; push("feedback", { id: b.id, step: 1 }); });
  $("#del") && ($("#del").onclick = (e) => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = "Tap again to delete"; return; } S.bookings = S.bookings.filter((x) => x.id !== b.id); save(); ui.stack = []; render(); toast("Deleted."); });
}

// ---------- notes the customer can show the professional ----------
function screenBrief(v, s) {
  const b = S.bookings.find((x) => x.id === s.id); if (!b) { ui.stack.pop(); return render(); }
  const br = b.brief; setTitle("Notes for professional");
  const secs = SECTIONS.map(([id, t]) => [id, t, br.items.filter((i) => i.section === id)]).filter((x) => x[2].length);
  if (s.pro) {
    v.innerHTML = `<div class="pro"><p>Hello! A few notes about my home for today's ${CATEGORIES[b.category].label.toLowerCase()} cleaning.</p>${secs.map(([, t, its]) => its.some((i) => i.on) ? `<h3>${t}</h3><ul>${its.filter((i) => i.on).map((i) => `<li>${esc(i.text)}</li>`).join("")}</ul>` : "").join("")}<p class="foot">These are my own notes. Only the work in the booked service is expected. Thank you!</p></div>
      <div class="sticky row"><button class="btn alt" id="ed">Edit</button><button class="btn blue" id="cp">Copy</button></div>`;
  } else {
    v.innerHTML = `<div class="note blue">Your notes, your choice. Untick or edit any line, then show it on your phone when the professional arrives.</div>
      <div class="card">${secs.length ? secs.map(([, t, its]) => `<div class="bsec"><h3>${t}</h3>${its.map((i) => `<div class="bitem ${i.on ? "" : "off"}"><input type="checkbox" data-on="${i.id}" ${i.on ? "checked" : ""} aria-label="Include this line"><div><span class="txt" contenteditable="true" data-txt="${i.id}">${esc(i.text)}</span><span class="why">${esc(i.why)}</span></div></div>`).join("")}</div>`).join("") : `<p class="empty">No notes yet. Answer the home questions or record a visit first.</p>`}</div>
      <div class="sticky row"><button class="btn alt" id="rf">Refresh</button><button class="btn blue" id="pv">Show to professional</button></div>`;
  }
  $$("[data-on]", v).forEach((x) => (x.onchange = () => { br.items.find((i) => i.id === x.dataset.on).on = x.checked; save(); keepScroll(); }));
  $$("[data-txt]", v).forEach((x) => (x.onblur = () => { const it = br.items.find((i) => i.id === x.dataset.txt); const t = x.textContent.trim(); if (t) { it.text = t; save(); } }));
  $("#pv") && ($("#pv").onclick = () => { s.pro = true; render(); $("#view").scrollTop = 0; });
  $("#ed") && ($("#ed").onclick = () => { s.pro = false; render(); });
  $("#rf") && ($("#rf").onclick = () => { b.brief = makeBrief(b.category, b); save(); toast("Updated from your latest records."); render(); });
  $("#cp") && ($("#cp").onclick = async () => { try { await navigator.clipboard.writeText(briefText(br)); toast("Copied."); } catch { toast("Copy is blocked here."); } });
}

// ================= ACCOUNT =================
const ACCT = [["home", "My home"], ["works", "What works"], ["data", "My data"], ["about", "About"]];
function tabAccount(v) {
  setTitle("Account");
  const sub = ui.acct; let body = "";
  const catChips = (c) => `<div class="chips" style="margin-bottom:12px">${ORDER.map((k) => `<button class="chip" data-ac="${k}" aria-pressed="${c === k}">${ICON[k]} ${CATEGORIES[k].label}</button>`).join("")}</div>`;
  if (sub === "home") {
    const c = ui.acctCat, qs = HOME_QUESTIONS[c], ans = (S.home[c] ||= {});
    body = `${catChips(c)}<div class="card">${qs.map((q) => `<div class="q"><span class="lab">${q.q}</span><div class="chips">${q.opts.map((o) => `<button class="chip" data-q="${q.id}" data-o="${esc(o)}" aria-pressed="${ans[q.id] === o}">${o}</button>`).join("")}</div></div>`).join("")}</div>`;
  } else if (sub === "works") {
    const c = ui.acctCat, L = learned(c);
    const li = (a, fn) => a.length ? `<ul>${a.map(fn).join("")}</ul>` : `<p class="empty">Nothing yet.</p>`;
    body = `${catChips(c)}<p class="small">Learned from ${L.visits} visit${L.visits === 1 ? "" : "s"}.</p>
      <div class="box keep"><h3>Keep doing</h3>${li(L.keep, (f) => `<li><b>${esc(f.label)}</b> · covered ${f.goods} of ${f.total}</li>`)}</div>
      <div class="box focus"><h3>Needs focus</h3>${li([...L.focus, ...L.improving], (f) => `<li><b>${esc(f.label)}</b> · ${L.improving.includes(f) ? "better last time" : OUTCOME_LABEL[f.lastOutcome].toLowerCase()}${f.issues > 1 ? `, ${f.issues} of ${f.total} visits` : ""}</li>`)}</div>
      <div class="box care"><h3>Take care</h3>${li(L.care, (x) => `<li>${esc(x.short || x.text)}</li>`)}</div>
      <div class="box scope"><h3>Not in package</h3>${li(L.scope, (f) => `<li>${esc(f.label)}</li>`)}</div>`;
  } else if (sub === "data") {
    body = `<div class="card"><h2>On this phone</h2><p class="small">${S.bookings.length} booking${S.bookings.length === 1 ? "" : "s"}. Keeping records: <b>${S.consent === true ? "on" : S.consent === false ? "only for now" : "not chosen"}</b>.</p>
      <div class="row">${S.consent !== true ? `<button class="btn teal" id="keep">Keep records</button>` : ""}<button class="btn alt" id="exp">Download</button><label class="btn alt" style="text-align:center;cursor:pointer">Load<input type="file" id="imp" accept="application/json" hidden></label></div>
      <button class="btn rose block" id="wipe" style="margin-top:10px">Delete everything</button></div>
      <div class="card"><h2>Sample home</h2><p class="small">A made-up home with past cleanings, to see how CleanProof learns. It replaces what is on this phone.</p><button class="btn amber block" id="sample">Load sample home</button></div>`;
  } else {
    const a = aiStatus();
    body = `<div class="grid2"><div class="stat s1"><b>124</b><span>cleaning posts analysed</span></div><div class="stat s2"><b>33%</b><span>uneven or unfinished work</span></div><div class="stat s3"><b>16</b><span>surface damage stories</span></div><div class="stat s4"><b>29</b><span>happy posts: keep what works</span></div></div>
      <div class="card"><h3>Why CleanProof</h3><p class="small">Uneven work is the top cleaning complaint, and damage stories are about surfaces: acid on marble, scratched taps, wet wooden floors. Nothing carries from one visit to the next, so each professional starts blind. Public posts lean negative, so these are signals, not rates. Source: <a href="https://gangulapallavi.github.io/UC-Discovery-Engine-NL/" target="_blank" rel="noopener">UC Discovery Engine</a>.</p></div>
      <div class="card"><h3>How the AI works</h3><p class="small">Rules read your notes in English or Hinglish, find tasks that were not covered, spot damage and package words, and ask you when your ticks and notes disagree. An optional AI model (DeBERTa-v3 xsmall, about 40 MB) runs inside your browser for sentences the rules are unsure about. Across visits, CleanProof counts what was covered for each task, and uses that to build your bundle, next date and notes.</p>
      <p class="small">AI model: <b>${{ off: "not loaded", loading: `downloading ${a.pct}%`, ready: "ready", error: "could not load" }[a.state]}</b> ${a.state === "off" || a.state === "error" ? `<button class="x" id="loadAI2" style="color:var(--violet)">Load it</button>` : ""}</p></div>
      <div class="card"><h3>Does the AI choose right?</h3><div id="scen" class="small">Loading test results…</div></div>
      <div class="card"><h3>What it does not do</h3><ul class="list small"><li>Book, message anyone, or touch any account</li><li>Change prices, give discounts or free redos (for an unfinished job, use Help in the app)</li><li>Track or score professionals: the rating only asks about covered work, and notes are about your home</li><li>Suggest chemicals or read photos</li><li>Fix late arrivals or cancellations</li></ul></div>
      <p class="small">Independent concept prototype for a product case study. Not made by, or linked to, Urban Company.</p>`;
  }
  v.innerHTML = `${consentBox()}<div class="seg">${ACCT.map(([id, t]) => `<button data-acct="${id}" aria-pressed="${sub === id}">${t}</button>`).join("")}</div>${body}`;
  bindConsent(v);
  $$("[data-acct]", v).forEach((x) => (x.onclick = () => { ui.acct = x.dataset.acct; render(); }));
  $$("[data-ac]", v).forEach((x) => (x.onclick = () => { ui.acctCat = x.dataset.ac; render(); }));
  $$("[data-q]", v).forEach((x) => (x.onclick = () => { const h = S.home[ui.acctCat]; h[x.dataset.q] = h[x.dataset.q] === x.dataset.o ? undefined : x.dataset.o; if (!h[x.dataset.q]) delete h[x.dataset.q]; save(); keepScroll(); }));
  $("#keep") && ($("#keep").onclick = () => { S.consent = true; save(); toast("Records kept on this phone."); render(); });
  $("#exp") && ($("#exp").onclick = () => download(`cleanproof-data-${today()}.json`, JSON.stringify(S, null, 2), "application/json"));
  $("#imp") && ($("#imp").onchange = async (e) => { try { const d = JSON.parse(await e.target.files[0].text()); if (!Array.isArray(d.bookings)) throw 0; S = { ...blank(), ...d }; save(); toast("Loaded."); render(); } catch { toast("That file is not CleanProof data."); } });
  $("#wipe") && ($("#wipe").onclick = (e) => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = "Tap again to delete everything"; return; } localStorage.removeItem(KEY); S = blank(); ui.stack = []; toast("Everything deleted."); render(); });
  $("#sample") && ($("#sample").onclick = () => loadSample());
  $("#scen") && fetch("tests/results.json").then((r) => r.json()).then((d) => { const t = d.by_tool; $("#scen").innerHTML = `<p style="margin:0 0 6px"><b>${d.passed} of ${d.total}</b> test scenarios routed correctly (target 90%).</p><ul class="list">${Object.entries(t).map(([k, x]) => `<li><code>${k}</code> ${x.passed}/${x.total}</li>`).join("")}</ul><p style="margin:6px 0 0">The 20 scenarios were written by the builder, not by customers, and the first run scored 18/20 before two rule gaps were fixed. A blind set from real users is the next step. <a href="https://github.com/gangulapallavi/MVP-1/blob/main/tests/scenarios.json" target="_blank" rel="noopener">See the scenarios</a>.</p>`; }).catch(() => ($("#scen").textContent = "Results not available."));
  $("#loadAI2") && ($("#loadAI2").onclick = () => { ui.useAI = true; loadAI().catch(() => {}); render(); });
}
onAI(() => { const s = top(); if ((!s && ui.tab === "account" && ui.acct === "about") || (s?.name === "feedback" && s.step === 3)) keepScroll(); });

// ================= sample home (made up, and labelled so) =================
function loadSample() {
  const keep = S.consent;
  S = blank(); S.consent = keep; S.sample = true;
  S.home.bathroom = { floor: "Marble", walls: "Matt or rough tiles", taps: "Shiny chrome", hard_water: "Yes", glass: "Yes" };
  S.home.sofa = { material: "Fabric", colour: "Light", covers: "No", kids_pets: "Kids" };
  const all = (cat, st) => Object.fromEntries(taskList(cat).map((a) => [a.id, st]));
  const mk = (category, ago, ticks, notes, rating, damage = { level: "none", area: "" }, added = [], priorities = [], followup = null) => {
    const date = addDays(today(), -ago);
    const b = { id: uid(), category, date, status: "done", pkg: "standard", addons: [], priorities, created: date, visit: { tasks: taskList(category).map((a) => a.id), ticks, labels: {}, added, damage, notes, photos: {}, rating, submitted: true, followup: followup && { answer: followup, date: addDays(today(), -ago + 55) } } };
    b.visit.record = analyseVisit({ category, ticks, labels: {}, notes, damage });
    b.visit.record.answered = {};
    const sg = suggestNext(b.visit.record.findings); b.visit.next = { days: sg.days, date: addDays(date, sg.days) };
    return b;
  };
  S.bookings = [
    mk("bathroom", 95, { ...all("bathroom", "good"), taps: "partly", glass: "missed", hard_water: "missed", exhaust: "not_in_package" }, "White marks are still there on the taps and shower glass.", { stars: 4, tags: ["Polite"] }, undefined, [], ["taps", "glass", "floor"], "uc"),
    mk("bathroom", 40, { ...all("bathroom", "good"), hard_water: "missed", exhaust: "not_in_package", ceiling: "missed" }, "Wall tiles looked much better. Hard water marks on the taps did not come off again. They forgot to clean the ceiling.", { stars: 3, tags: ["On time"] }, { level: "slight", area: "taps" }, ["ceiling"], ["hard_water", "wall_tiles"]),
    mk("sofa", 60, { ...all("sofa", "good"), stains: "partly" }, "Seats came out fresh. One coffee stain on the armrest is still visible. Sofa stayed wet till night.", { stars: 4, tags: ["Thorough"] }),
  ];
  const up = { id: uid(), category: "kitchen", date: addDays(today(), 3), status: "upcoming", pkg: "standard", addons: [], created: today() };
  up.brief = makeBrief("kitchen", up); S.bookings.push(up);
  save(); ui.tab = "home"; ui.stack = []; render(); $("#view").scrollTop = 0; toast("Sample home loaded (made up).");
}

// first open: show the just-completed service straight away (a demo booking for new visitors)
(function firstOpen() {
  if (!S.bookings.length) { S.bookings.push({ id: uid(), category: "bathroom", date: today(), status: "done", pkg: "standard", addons: [], created: today(), demo: true }); }
  const p = pending().sort((a, b) => b.date.localeCompare(a.date))[0];
  if (p) { ui.tab = "home"; startFeedback(p.id); } else render();
})();
