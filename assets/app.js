import { CATEGORIES, STATUS, HOME_QUESTIONS, OUTCOME_LABEL, KIND, SECTIONS, analyseVisit, learn, buildBrief, briefText, summarise, extraMissedItems, suggestNext, makeBundle, classifyNeed, compareExpectations, NEED, ROOMS, roomsToHome, roomQuestionsFor, BETTER, betterInfo, analyseBetter } from "./engine.js";
import { loadAI, readNotesWithAI, aiStatus, onAI } from "./ai.js";

// ================= state =================
const KEY = "cleanproof.v2";
const ICON = { bathroom: "🛁", kitchen: "🍳", home: "🏠", sofa: "🛋️", carpet: "🧶", mattress: "🛏️" };
const NAME = { bathroom: "Bathroom cleaning", kitchen: "Kitchen cleaning", home: "Full home cleaning", sofa: "Sofa cleaning", carpet: "Carpet cleaning", mattress: "Mattress cleaning" };
const ORDER = ["bathroom", "kitchen", "home", "sofa", "carpet", "mattress"];
const blank = () => ({ rooms: {}, profile: {}, notes: {}, bookings: [], consent: null, sample: false, hide: {}, noticed: [], guard: {} });
let S = load();
function load() { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && Array.isArray(v.bookings) ? { ...blank(), ...v, rooms: v.rooms || {}, profile: v.profile || {}, notes: v.notes || {} } : blank(); } catch { return blank(); } }
function save() { if (S.consent !== true) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast("Phone storage is full. Remove a photo."); } }

const ui = { tab: "home", stack: [], bookSeg: "upcoming", acct: "profile", acctCat: "bathroom", room: "bathroom", edit: {}, profEdit: false, worksEdit: false, betterOpen: null, useAI: false };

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
const lkey = (x) => x.short || x.text || x.label;
const learned = (cat) => {
  const L = learn(visits(), cat, roomsToHome(S.rooms)); const h = (S.hide || {})[cat] || [];
  if (h.length) for (const k of ["keep", "focus", "improving", "care", "scope"]) if (Array.isArray(L[k])) L[k] = L[k].filter((x) => !h.includes(k + "|" + lkey(x)));
  // Damage is a complaint, handled through Help. It is kept out of preferences and the next-booking bundle.
  L.focus = L.focus.filter((x) => x.lastOutcome !== "damage");
  // Only tasks already in the package can be put first; anything outside it is listed, never added.
  const isExtra = (x) => !!CATEGORIES[cat].areas.find((y) => y.id === x.area)?.extra;
  L.scope = [...L.scope, ...[...L.focus, ...L.improving].filter((x) => isExtra(x) && !L.scope.some((y) => y.area === x.area))];
  L.focus = L.focus.filter((x) => !isExtra(x)); L.improving = L.improving.filter((x) => !isExtra(x));
  L.care = L.care.filter((x) => x.from === "home");
  L.expect = (L.expect || []).filter((e) => betterInfo(e.id)?.group !== "damage");
  return L;
};
const bump = (k) => { (S.guard ||= {})[k] = (S.guard[k] || 0) + 1; save(); };
const PEN = `<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25zm17.7-10.2a1 1 0 0 0 0-1.42l-2.33-2.33a1 1 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>`;
const penBtn = (attr, label) => `<button class="pen" ${attr} aria-label="${label}" title="${label}">${PEN}<span>Edit</span></button>`;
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
  const v = $("#view"), s = top(); lastTrace = null;
  const screens = { need: screenNeed, help: screenHelp, service: screenService, book: screenBook, feedback: screenFeedback, brief: screenBrief, record: screenRecord, addPast: screenAddPast };
  if (s) screens[s.name](v, s);
  else ({ home: tabHome, bookings: tabBookings, account: tabAccount })[ui.tab](v);
  renderGuide();
}
const setTitle = (t) => ($("#title").textContent = t);

// ================= side guide: what each screen does and why =================
const GUIDE = {
  done: ["1", "Your record of this visit", "Right after the visit, the app opens here. Every task starts unconfirmed: the customer taps each one as done or not done, and can mark it \"Not in my package\". Notes under Others are read by the AI, which offers to add missed tasks. \"What could have been better?\" sets expectations for next time. Damage has its own question and goes to Help. Photos are optional.", "Nothing counts as done until the customer confirms it. This record is the memory that carries over to the next visit; it is not a rating."],
  next: ["2", "When to book next", "CleanProof sums up what it understood and asks one quick question if your ticks and note disagree. It then shows one suggested date (30, 45 or 60 days) and a \"Not needed\" option. A calendar reminder is one tap.", "A small helper, not the main idea: public data barely mentions not knowing when to rebook, so this is a test-to-learn feature. \"Not needed\" taps are a guardrail against pushing people."],
  rate: ["3", "Rate your service", "The usual app rating, unchanged: stars only. The checklist from step 1 is the customer's own record of the visit and is never turned into a score for the professional.", "UC uses ratings to manage professionals, and the case rules out changing that. So CleanProof leaves the rating exactly as it is and keeps its own record separate."],
  record: ["3", "Visit record", "A clean summary: covered, partly, not covered and outside the package. It also shows what the customer wanted vs what happened, the suggested next date, and \"Have you booked again?\".", "The record is the memory between visits. \"Booked again?\" is a leftover signal for the 90-day metric that the customer reports themselves."],
  home: ["4", "Home", "The top card shows a completed service waiting for your record (tap Give feedback). Below: \"Personalised for you\" bundles with their suggested dates, and all cleaning services.", "The next need usually goes to someone who already knows the house. Here the app is the one that remembers it."],
  need: ["4", "What brings you back?", "Before showing any paid option, one tap (or a sentence) on why the customer is here. A new need shows the bundle. Last visit's leftover goes to Help instead. \"My house help can manage\" gets no suggestion.", "Redos don't count toward the metric, and pushing a paid service for an old problem breaks trust. This is the guardrail against nudging people into services they don't need."],
  help: ["4", "No new booking needed", "The customer is told honestly that no booking is needed, or is sent to Help for last visit's leftover, with the list of what was left to copy.", "Saying \"you don't need us now\" builds the trust that brings the next real booking."],
  service: ["4", "Regular vs Personalised", "Regular is the usual package. Personalised is the same package, price and time, built from past feedback: tasks you flagged are put first, nothing extra is added, and tasks outside the package are only listed so you can add them yourself. Care notes come from the home details. \"Not needed right now\" closes it with no reminder.", "The customer no longer has to explain the home again or hope the next visit fits it. That uncertainty is what sends the next need elsewhere."],
  book: ["4", "Book", "\"Fit to my home\" lets the customer choose to share their My home answers with this booking (check or edit them here), plus \"What matters most this time?\" with up to 3 tasks. Nothing is actually booked.", "Damage stories in the data are about surfaces. Sharing the home details first, by choice, means the visit can start right. The priorities are checked after the visit."],
  bookings: ["", "Bookings", "Completed services waiting for feedback show at the top. Tap one to open the checklist again. Upcoming bookings have My home notes (shared only if you turn sharing on), and past ones show their record.", "Feedback stays one tap away until it is given, so the next booking can be personalised."],
  brief: ["4", "My home notes", "An editable list built from the customer's home details and past visits: care notes, focus tasks, what to keep, and questions about the package. Sharing is off until the customer turns on \"Share with this booking\".", "The customer chooses to share their home notes with the next booking. It is their information about their home, not instructions to the professional."],
  addPast: ["", "Add a past cleaning", "Record a real cleaning you had earlier, to test the flow on your own experience.", "Lets testers use a real task, as Part 6 asks."],
  account_profile: ["", "Profile", "Your name, number and address, plus your data controls and a sample home. Tap Save; tap the pencil to edit. Everything stays on this phone.", "A real app needs who and where. Here it also shows that nothing leaves the device."],
  account_noticed: ["", "Things I noticed", "A simple list of things the customer spots at home, like a leaking tap or an AC that isn't cooling, with the date. A small label says which service UC offers for it. There is no book button and no reminder.", "The 90-day metric counts a return in any category, and in the survey more people came back for a different service than the same one. This keeps those needs in one place without pushing a booking."],
  account_home: ["", "My home", "Room tabs: Bathroom, Kitchen, Living room, Bedroom, Gym, Balcony and Household, plus Things I noticed. Each asks what the surfaces and furniture are made of. Tap answers, then Save; tap the pencil to change.", "The customer's home details are saved once and can be shared with a booking when the customer chooses. Damage stories in the data are about surfaces, so this is where the right products start."],
  account: ["", "Account", "Profile, My home (rooms plus Things I noticed) and What works (what CleanProof learned: keep, focus, care, outside package). Every section has a pencil to edit.", "Everything stays on this phone, and the customer can see, change or delete it."],
};
// Guided tour: what to tap next on each screen, and which element to highlight in the phone.
const TOUR = [
  ["done", "Fill your record", (st) => ["Tap each task: once for <b>✓ Done</b>, twice for <b>✕ Not done</b>, three times for <b>? Not checked</b> (or <b>Mark the other … as done</b>). Type missed items under <b>Others</b>.", "Optional: <b>What could have been better?</b> and <b>Was anything damaged?</b>", "Tap <b>Next</b>."], () => "#next1"],
  ["next", "Pick the next booking date", () => { const sn = (lastTrace || []).find((t) => t[0] === "suggest_next"); return ["Read <b>What we understood</b>. Under <b>How your note was read</b>, tap <b>✓ Right</b> or <b>Change</b>.", `Keep the suggested date, pick 30, 45 or 60 days, or tap <b>Not needed</b>.${sn ? `<span class="why-date"><b>Why ${esc(sn[1])}:</b> ${esc(sn[2] || "")}<br>Rule: many missed → 30 days, some → 45, none → 60.</span>` : ""}`, "Tap <b>Next</b>."]; }, () => "#n3"],
  ["rate", "Rate your service", () => ["This is the app's usual rating, unchanged. Tap the <b>stars</b>.", "Tap <b>Submit</b>."], () => (S.bookings.some((b) => b.visit?.rating?.stars && !b.visit.submitted) ? "#sub" : ".starpick")],
  ["record_fresh", "See your record", () => ["Your next visit is now personalised.", "Tap <b>Account</b> at the bottom to add your details and your home."], () => '[data-tab="account"]'],
  ["account_profile", "Add your details", () => ["Fill in name, number and address (made-up is fine).", "Tap <b>Save details</b>, then tap <b>My home</b> at the top."], () => (Object.keys(S.profile).some((k) => S.profile[k]) && !ui.profEdit ? '[data-acct="home"]' : "#psave")],
  ["account_home", "Describe your home", () => ["Pick a room tab (Bathroom, Kitchen, Living room…).", "Tap your answers, then <b>Save</b>. Tap the pencil later to change them.", "Optional: open <b>Things I noticed</b> to note a leaking tap or AC issue.", "Then tap <b>Home</b> at the bottom to book."], () => (ui.edit[ui.room] || !Object.keys(S.rooms[ui.room] || {}).length ? "[data-rdone]" : '[data-tab="home"]')],
  ["home", "Make a new booking", () => ["Tap <b>Bathroom</b> (or the <b>Personalised for you</b> card)."], () => '.tile[data-svc="bathroom"]'],
  ["need", "Say why you're back", () => ["Tap <b>Regular clean is due</b> (or type a reason).", "Tap <b>Continue</b>. Try \"Only last visit's leftover\" too: it sends you to Help instead of a paid booking."], () => (top()?.choice || top()?.text ? "#go" : '[data-need="due"]')],
  ["service", "Choose Regular or Personalised", () => ["Compare the two. Personalised shows missed tasks, your feedback and care notes.", "Tap <b>Choose personalised</b>, or <b>Not needed right now</b> to leave without booking."], () => '[data-pick="personal"]'],
  ["book", "Fit the booking to your home", () => ["<b>Fit to my home</b> shares your home details with this booking. Keep it on if you want to share; check or edit the answers.", "Pick up to 3 things that matter most.", "Tap <b>Book (demo)</b>."], () => "#go"],
  ["bookings", "Check your bookings", () => ["Upcoming: tap <b>My home notes</b>.", "Past: view records. A completed service without feedback stays on top; tap it to fill it."], () => (pending().length ? "[data-fb]" : "[data-brief]")],
  ["brief", "My home notes", () => ["Untick or edit any line.", "Turn on <b>Share with this booking</b> if you want to share them.", "Tap <b>Preview</b> to see what would be shared."], () => (top()?.pro ? "#cp" : "#pv")],
];
const TOUR_EXTRA = {
  account_noticed: ["Things I noticed", ["Tap a quick option (e.g. <b>+ Leaking tap</b>) or type your own and tap <b>Add</b>.", "Nothing is booked. Tap ✕ to remove a note."], "[data-nt]"],
  help: ["No booking needed", ["Read the message, copy the list if you want.", "Tap <b>Done</b>, or <b>See packages anyway</b>."], "#hm"],
  record: ["Visit record", ["Answer <b>Have you booked again?</b>.", "Tap <b>See my bundle</b> to see the personalised plan."], "[data-fu]"],
  addPast: ["Add a past cleaning", ["Pick the service and date, tap <b>Next</b>."], "#go"],
  account_works: ["What works", ["See what CleanProof learned per service: keep, focus, care, outside package.", "Tap the pencil to remove anything that is wrong, then Save."], null],
};
function guideKey() {
  const s = top();
  if (!s) return ui.tab === "account" ? (ui.acct === "home" && ui.room === "noticed" ? "account_noticed" : "account_" + ui.acct) : ui.tab;
  if (s.name === "feedback") return ["", "done", "next", "rate"][s.step];
  if (s.name === "record") return s.fresh ? "record_fresh" : "record";
  return s.name;
}
const WHY = {
  done: "Your next visit starts from what this one missed.",
  next: "A gentle date, or none. No push.",
  rate: "The usual rating stays unchanged.",
  record: "This record is what the next visit remembers.",
  record_fresh: "This record is what the next visit remembers.",
  home: "Your home's memory lives here, not with one professional.",
  need: "Only suggests a cleaning if you really need one.",
  help: "Leftover work goes to Help, not a new booking.",
  service: "You don't have to explain your home again.",
  book: "Share your home details only if you want to.",
  bookings: "Records and notes stay one tap away.",
  brief: "Your notes, shared only by your choice.",
  addPast: "Try it with a cleaning you really had.",
  account_profile: "Everything stays on this phone.",
  account_home: "Saved once, so the right products can come.",
  account_noticed: "Other things to fix, without a booking push.",
  account_works: "Remove anything that is wrong.",
};
function guardHTML() {
  const g = S.guard || {}; const pct = (a, b) => (b ? Math.round((100 * a) / b) + "%" : "–");
  return `<div class="guide-card guard"><span class="eyebrow">Guardrail metrics · this phone</span>
    <div class="gm"><span>Next date "Not needed"</span><b>${g.dateNone || 0} of ${g.dateShown || 0} · ${pct(g.dateNone || 0, g.dateShown || 0)}</b></div>
    <div class="gm"><span>Bundle chosen when shown</span><b>${g.bundlePicked || 0} of ${g.bundleShown || 0} · ${pct(g.bundlePicked || 0, g.bundleShown || 0)}</b></div>
    <div class="gm"><span>Bundle "Not needed"</span><b>${g.bundleNone || 0}</b></div>
    <p class="small" style="margin:6px 0 0">A high "Not needed" rate means CleanProof is pushing too hard.</p></div>`;
}
const doneSteps = [];
let lastKey = null;
function renderGuide() {
  const el = $("#guide"); if (!el) return;
  const key = guideKey();
  if (lastKey && lastKey !== key) { const t = TOUR.find((x) => x[0] === lastKey); if (t && !doneSteps.includes(t[1])) doneSteps.push(t[1]); }
  lastKey = key;
  const ti = TOUR.findIndex((t) => t[0] === key);
  let title, taps, target;
  if (ti >= 0) { const t = TOUR[ti]; title = t[1]; taps = t[2](); target = t[3](); }
  else { const x = TOUR_EXTRA[key] || ["", [], null]; [title, taps, target] = x; }
  const g = GUIDE[key] || GUIDE[key.split("_")[0]] || GUIDE[key.replace("_fresh", "")] || null;
  const acct = key.startsWith("account") ? `<div class="guide-card acct-feat"><span class="eyebrow">In Account</span><ul>
      <li><b>Profile</b>: name, number, address. Fill in, tap <b>Save</b>; pencil to edit.</li>
      <li><b>My home</b>: pick a room, tap what your floors, walls and furniture are made of, tap <b>Save</b>. Helps the right products come.</li>
      <li><b>Things I noticed</b> (in My home): note a leaking tap or AC issue for later. Nothing is booked.</li>
      <li><b>What works</b>: what was learned from your visits. Pencil to remove anything wrong.</li></ul></div>` : "";
  const doneHTML = doneSteps.length ? `<div class="done-list"><span class="eyebrow">Done so far</span><ul>${doneSteps.map((d) => `<li>✓ ${d}</li>`).join("")}</ul></div>` : "";
  el.innerHTML = `<span class="eyebrow">On this screen · follow these steps</span>
    <div class="tap-card"><h3>${title}</h3><ol>${taps.map((t) => `<li>${t}</li>`).join("")}</ol></div>
    ${WHY[key] ? `<p class="why-line"><b>Use:</b> ${WHY[key]}</p>` : ""}
    ${acct}
    <details class="more" ${ui.details ? "open" : ""}><summary>Show details</summary>
    ${g ? `<div class="guide-card"><span class="eyebrow">What this screen does</span><p>${g[2]}</p><p class="why"><b>Why it's here:</b> ${g[3]}</p></div>` : ""}
    </details>
    ${doneHTML}`;
  const md = el.querySelector("details.more"); if (md) md.ontoggle = () => (ui.details = md.open);
  $$(".tour-target").forEach((e) => e.classList.remove("tour-target"));
  // No outline box: the selected tab already shows where the user is.
}
function consentBox() {
  if (S.consent !== null) return "";
  return `<div class="consent"><h3>Keep your cleaning records on this phone?</h3><p class="small">There is no server. Your answers stay in this browser and are never sent anywhere.</p>
  <div class="row"><button class="btn teal" data-consent="yes">Yes, keep them</button><button class="btn alt" data-consent="no">Only for now</button></div></div>`;
}
function bindConsent(v) { $$("[data-consent]", v).forEach((b) => (b.onclick = () => { S.consent = b.dataset.consent === "yes"; if (S.consent) save(); else localStorage.removeItem(KEY); render(); })); }

// ================= My Home room editor (used in Account and in booking) =================
function roomBlock(room, qs) {
  const ans = S.rooms[room.id] || {};
  const answered = qs.filter((q) => ans[q.id]);
  const editing = ui.edit[room.id] ?? answered.length === 0;
  const shown = (q) => ans[q.id] === "Other" && ans[q.id + "_other"] ? `Other: ${ans[q.id + "_other"]}` : ans[q.id];
  if (!editing) return `<div class="card-head"><h3>${room.icon || ""} ${room.label}</h3>${penBtn(`data-redit="${room.id}"`, `Edit ${room.label.toLowerCase()}`)}</div><div class="room-view">${qs.map((q) => `<div class="rv"><span>${q.q}</span><b>${ans[q.id] ? esc(shown(q)) : `<span class="muted">Not answered</span>`}</b></div>`).join("")}</div>`;
  return `${qs.map((q) => `<div class="q"><span class="lab">${q.q}</span><div class="chips">${q.opts.map((o) => `<button class="chip" data-rq="${room.id}|${q.id}" data-o="${esc(o)}" aria-pressed="${ans[q.id] === o}">${o}</button>`).join("")}</div>${ans[q.id] === "Other" ? `<input type="text" class="other-in" data-ro="${room.id}|${q.id}" maxlength="60" placeholder="Type it, e.g. terrazzo" value="${esc(ans[q.id + "_other"] || "")}">` : ""}</div>`).join("")}
    <button class="btn violet block" data-rdone="${room.id}">Save</button>`;
}
function bindRooms(v) {
  $$("[data-rq]", v).forEach((x) => (x.onclick = () => { const [r, q] = x.dataset.rq.split("|"); const a = (S.rooms[r] ||= {}); a[q] = a[q] === x.dataset.o ? undefined : x.dataset.o; if (!a[q]) delete a[q]; ui.edit[r] = true; save(); keepScroll(); }));
  $$("[data-ro]", v).forEach((x) => (x.oninput = () => { const [r, q] = x.dataset.ro.split("|"); (S.rooms[r] ||= {})[q + "_other"] = x.value.trim(); save(); }));
  $$("[data-rdone]", v).forEach((x) => (x.onclick = () => { ui.edit[x.dataset.rdone] = false; save(); toast("Saved."); keepScroll(); }));
  $$("[data-redit]", v).forEach((x) => (x.onclick = () => { ui.edit[x.dataset.redit] = true; keepScroll(); }));
}

// ================= HOME =================
const pending = () => S.bookings.filter((b) => b.status === "done" && !b.visit?.submitted);
const pendingCard = (b) => `<button class="done-banner as-card" data-fb="${b.id}"><div class="tick">✓</div><div style="flex:1;text-align:left"><span class="eyebrow">Past booking · feedback pending</span><b>Service completed</b><span>${NAME[b.category]} · ${fmt(b.date)}</span></div><span class="chev">›</span></button>`;
function bindPending(v) { $$("[data-fb]", v).forEach((b) => (b.onclick = () => startFeedback(b.dataset.fb))); }

function tabHome(v) {
  setTitle("Home");
  const fy = ORDER.map((c) => ({ c, L: learned(c), last: lastDone(c) })).filter((x) => x.L.visits && x.last);
  v.innerHTML = `${consentBox()}
  ${pending().length ? pending().map((b) => `<button class="hero hero-fb" data-fb="${b.id}"><span class="eyebrow">✓ Service completed · feedback pending</span><h1>${NAME[b.category]} · ${fmt(b.date)}</h1><p>Note what was covered, so your next visit starts with what this one learned.</p><span class="hero-cta">Give feedback ›</span></button>`).join("")
    : `<div class="hero"><h1>Your home, remembered</h1><p>Nothing carries over from one visit to the next today. CleanProof keeps what you tell it, so the next visit can fit your home.</p></div>`}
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
// The AI trace is shown in the right-hand panel, not inside the phone.
let lastTrace = null;
function traceBox(steps) { lastTrace = steps; return ""; }
const traceHTML = (steps) => `<div class="guide-card trace-side"><span class="eyebrow">How CleanProof decided</span><ol>${steps.map(([tool, what, out]) => `<li><code>${tool}</code> ${esc(what)}${out ? ` <span class="small">· ${esc(out)}</span>` : ""}</li>`).join("")}</ol></div>`;

// ---------- service page: standard vs personalised ----------
function screenService(v, s) {
  const c = s.cat; setTitle(NAME[c]);
  const L = learned(c), B = makeBundle(L, c);
  s.addons ??= {};
  const chosenAdd = B.addons.filter((a) => s.addons[a.label]);
  v.innerHTML = `<div class="banner"><span>${ICON[c]}</span></div><h1 style="font-size:1.35rem">${NAME[c]}</h1><p class="small" style="margin-bottom:14px">✓ Remembers your home &nbsp;·&nbsp; ✓ You choose what to share</p>
  ${s.mixed ? `<div class="note amber">You also mentioned an old issue. Please report it with <b>Help</b> on your last booking, so it is fixed there and not paid for again.</div>` : ""}
  ${L.visits ? `<div class="pkg personal"><div class="head"><h2>✨ Personalised</h2><span class="pill-tag pt-free">Same price</span></div>
    <p class="small">Based on your feedback from ${L.visits > 1 ? `your last ${L.visits} bookings` : "your last booking"}. Same tasks as Regular, in your order:</p>
    ${B.focus.length ? `<h3>Put first (already in your package)</h3><ul>${B.focus.map((f) => `<li>${esc(f.label)} <span class="why">· ${esc(f.why)}</span></li>`).join("")}</ul>` : ""}
    <p class="small">Same package, same price, same time. Only the order changes: tasks you flagged come first. No extra work is added.</p>
    ${B.addons.length ? `<h3>Not in your package</h3><p class="small" style="margin:0 0 6px">${B.addons.map((a) => esc(a.label)).join(", ")}. If you want these, add them yourself at checkout as usual.</p>` : ""}
    ${B.expect.length ? `<h3>Set from your feedback</h3><ul>${B.expect.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
    ${B.keep.length ? `<h3>Keep as before</h3><div class="tasks">${B.keep.map((k) => `<span class="task">✓ ${esc(k)}</span>`).join("")}</div>` : ""}
    ${B.care.length ? `<h3>Care for your home</h3><ul>${B.care.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
    ${traceBox([["learn", `${L.visits} saved visit${L.visits > 1 ? "s" : ""}: ${L.keep.length} kept, ${L.focus.length + L.improving.length} need focus, ${L.scope.length} outside package`], ["make_bundle", `${B.focus.length} focus (no extra cost), ${B.expect.length} expectation${B.expect.length === 1 ? "" : "s"}, ${B.addons.length} add-on${B.addons.length === 1 ? "" : "s"}, ${B.care.length} care note${B.care.length === 1 ? "" : "s"}`]])}
    <button class="btn amber block" data-pick="personal">Choose personalised</button></div>
  <button class="btn alt block" id="notneeded" style="margin-bottom:12px">Not needed right now</button>
  <p class="small" style="text-align:center">Complaints and refunds work as usual through Help. Nothing is booked automatically.</p>` :
    `<div class="note amber">✨ After your first ${CATEGORIES[c].label.toLowerCase()} cleaning, tell us what was covered. Your next package will be personalised here.</div>`}
  <div class="pkg"><div class="head"><h2>Regular</h2><span class="pill-tag pt-slate">Usual price</span></div>
    <div class="tasks">${B.standard.map((t) => `<span class="task">${esc(t)}</span>`).join("")}</div>
    <p class="small">Typical tasks. Your actual package list is shown when you book.</p>
    <button class="btn ${L.visits ? "alt" : "teal"} block" data-pick="standard">Choose regular</button></div>`;
  $$("[data-add]", v).forEach((x) => (x.onchange = () => { s.addons[x.dataset.add] = x.checked; render(); }));
  if (L.visits && !s.counted) { s.counted = true; bump("bundleShown"); }
  $("#notneeded") && ($("#notneeded").onclick = () => { bump("bundleNone"); toast("Okay. Nothing booked, and no reminder."); ui.stack = []; ui.tab = "home"; render(); });
  $$('[data-pick="personal"]', v).forEach((x) => x.addEventListener("click", () => bump("bundlePicked"), { capture: true }));
  $$("[data-pick]", v).forEach((x) => (x.onclick = () => push("book", { cat: c, pkg: x.dataset.pick, addons: x.dataset.pick === "personal" ? chosenAdd.map((a) => a.label) : [], date: addDays(today(), 2) })));
}

// ---------- book: home questions + date ----------
function screenBook(v, s) {
  const c = s.cat; setTitle("Book " + CATEGORIES[c].label.toLowerCase());
  s.fit ??= true;
  const rooms = roomQuestionsFor(c);
  v.innerHTML = `<div class="card fit"><div class="fit-head"><div><h2>🏠 Fit to my home</h2><p class="small" style="margin:0">Choose to share your home details with this booking: surfaces, furniture and what needs care. Turn it off to share nothing.</p></div>
      <label class="switch-ui"><input type="checkbox" id="fit" ${s.fit ? "checked" : ""}><span></span></label></div>
    ${s.fit ? rooms.map((r) => `<div class="fit-room"><h3>${r.icon} ${r.label}</h3>${roomBlock(r, r.qs)}</div>`).join("") + `<div class="q" style="margin:10px 0 0"><label class="lab" for="hn">Anything else about your home? (optional)</label><input type="text" id="hn" maxlength="160" placeholder="e.g. Please don't move the plants" value="${esc(S.notes[c] || "")}"></div>` : ""}</div>
  <div class="card"><h2>What matters most this time?</h2><p class="small">Pick up to 3. We'll check these after the visit.</p>
    <div class="chips">${prioOpts(c, s).map((a) => `<button class="chip" data-pr="${a.id}" aria-pressed="${(s.prio ||= []).includes(a.id)}">${esc(a.label)}</button>`).join("")}</div></div>
  <div class="card"><div class="q"><label class="lab" for="bd">Date</label><input type="date" id="bd" min="${today()}" value="${s.date}"></div>
    <p class="small" style="margin:0">${s.pkg === "personal" ? `✨ Personalised package${s.addons.length ? ` + ${s.addons.length} add-on${s.addons.length > 1 ? "s" : ""}` : ""}` : "Regular package"}${s.fit ? " · 🏠 Fit to my home" : ""}</p></div>
  <div class="sticky"><button class="btn teal block" id="go">Book (demo)</button><p class="small" style="text-align:center;margin:6px 0 0">Demo only. Nothing is booked or sent.</p></div>`;
  const keepNote = () => { const h = $("#hn"); if (h) S.notes[c] = h.value.trim(); };
  bindRooms(v);
  $$("[data-rq],[data-rdone],[data-redit]", v).forEach((x) => x.addEventListener("click", keepNote, { capture: true }));
  $("#fit").onchange = (e) => { keepNote(); s.fit = e.target.checked; keepScroll(); };
  $("#hn") && ($("#hn").onchange = () => { keepNote(); save(); });
  $$("[data-pr]", v).forEach((x) => (x.onclick = () => { keepNote(); const id = x.dataset.pr; s.prio = s.prio.includes(id) ? s.prio.filter((y) => y !== id) : s.prio.length < 3 ? [...s.prio, id] : (toast("Up to 3, please."), s.prio); keepScroll(); }));
  $("#bd").onchange = (e) => { s.date = e.target.value && e.target.value >= today() ? e.target.value : today(); };
  $("#go").onclick = () => {
    keepNote();
    const b = { id: uid(), category: c, date: s.date, status: "upcoming", pkg: s.pkg, addons: s.addons, priorities: s.prio || [], fit: s.fit, created: today() };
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
  if (b.fit === false) br.items = br.items.filter((i) => i.section !== "care");
  const note = b.fit !== false && S.notes[c]; if (note) br.items.push({ id: "hn" + uid(), section: "pref", text: note, why: "Your home note", on: true });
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
      ${b.visit.next?.date ? `<br><span class="small">Next suggested: ${fmt(b.visit.next.date)}</span>` : ""}
      ${b.visit.followup ? `<br><span class="small">Booked again: ${FOLLOW.find((x) => x[0] === b.visit.followup.answer)[1].toLowerCase()}</span>` : ""}</div></div>
      <div class="row" style="margin-top:10px"><button class="btn alt" data-rec="${b.id}">View record</button><button class="btn teal" data-again="${b.category}">Book again</button></div></div>`;
  };
  v.innerHTML = `${consentBox()}${pending().map(pendingCard).join("")}<div class="seg"><button data-seg="upcoming" aria-pressed="${seg === "upcoming"}">Upcoming (${up.length})</button><button data-seg="past" aria-pressed="${seg === "past"}">Past (${past.length})</button></div>
  ${seg === "upcoming" ? (up.length ? up.map((b) => `<div class="card"><div class="bk"><span class="ic c-${b.category}">${ICON[b.category]}</span><div class="info"><b>${NAME[b.category]}</b><span class="small">${fmt(b.date)} · ${b.pkg === "personal" ? "✨ Personalised" : "Regular"}${b.addons?.length ? ` + ${b.addons.length} add-on${b.addons.length > 1 ? "s" : ""}` : ""}</span></div></div>
      <div class="row" style="margin-top:10px"><button class="btn blue" data-brief="${b.id}">My home notes${b.share ? " · shared" : ""}</button><button class="btn alt" data-done="${b.id}">Mark done</button></div>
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
const FSTEPS = ["Your record", "Next booking", "Rating"];
function startFeedback(id) {
  const b = S.bookings.find((x) => x.id === id);
  const tasks = taskList(b.category).map((a) => a.id);
  (b.addons || []).forEach((lab) => { const a = CATEGORIES[b.category].areas.find((x) => x.label === lab); if (a && !tasks.includes(a.id)) tasks.push(a.id); });
  b.visit ||= { tasks, ticks: {}, labels: {}, added: [], damage: { level: "none", area: "" }, notes: "", better: [], betterText: "", photos: {}, record: null, next: null, rating: null, submitted: false };
  push("feedback", { id, step: 1 });
}
function screenFeedback(v, s) {
  const b = S.bookings.find((x) => x.id === s.id); if (!b) { ui.stack.pop(); return render(); }
  const f = b.visit, c = b.category;
  setTitle(CATEGORIES[c].label + " · " + fmtShort(b.date));
  const head = `<div class="stepname">Step ${s.step} of 3 · ${FSTEPS[s.step - 1]}</div><div class="progress"><span style="width:${(s.step * 100) / 3}%"></span></div>`;
  if (s.step === 1) {
    const all = [...f.tasks, ...f.added];
    const left = all.filter((t) => !f.ticks[t]).length;
    v.innerHTML = `<div class="opener"><b>Every clean, better than the last.</b> Tap each task to confirm if it was done. Your next cleaning will know what to put first, within your usual package.</div>
      <div class="done-banner"><div class="tick">✓</div><div><b>Service completed</b><span>${NAME[c]} · ${fmt(b.date)}</span></div></div>
      ${b.demo ? `<div class="chips demo-row"><span class="small" style="align-self:center;white-space:nowrap">Demo. Try another:</span>${ORDER.filter((k) => k !== c).map((k) => `<button class="chip" data-demo="${k}">${ICON[k]} ${CATEGORIES[k].label}</button>`).join("")}</div>` : ""}
      ${head}
      <div class="card"><h2>Your record of this visit</h2><p class="small">Nothing counts until you confirm it. Tap a task once for <b>✓ Done</b>, twice for <b>✕ Not done</b>, three times for <b>? Not checked</b> if you didn't look. This record is yours; it is not a rating.</p>
      <div class="cgrid">${all.map((t) => { const st = f.ticks[t]; const ok = st === "good" || st === "partly", nc = st === "unchecked", no = st && !ok && !nc; return `<button class="crow ct ${ok ? "is-done" : nc ? "nc" : no ? "off" : "unset"}" data-ct="${t}" title="${ok ? "Done" : nc ? "Not checked" : no ? "Not done" : "Not confirmed yet"}"><span class="mark">${ok ? "✓" : nc ? "?" : no ? "✕" : "○"}</span><span>${esc(labelOf(c, t, b))}</span>${f.added.includes(t) ? `<span class="new-tag">added</span>` : ""}</button>`; }).join("")}</div>
      ${left ? `<button class="x" id="allDone" style="margin-top:10px;color:var(--purple)">Mark the other ${left} as done</button>` : ""}
      ${all.some((t) => f.ticks[t] && f.ticks[t] !== "unchecked" && !(f.ticks[t] === "good" || f.ticks[t] === "partly")) ? `<div class="notdone"><span class="small">Not done. Was it outside your package?</span>${all.filter((t) => f.ticks[t] && f.ticks[t] !== "unchecked" && !(f.ticks[t] === "good" || f.ticks[t] === "partly")).map((t) => `<div class="mini-row"><b>${esc(labelOf(c, t, b))}</b><button class="mini" data-nip="${t}" aria-pressed="${f.ticks[t] === "not_in_package"}">Not in my package</button>${f.added.includes(t) ? `<button class="x" data-rm="${t}">remove</button>` : ""}</div>`).join("")}</div>` : ""}</div>
      <div class="card"><div class="q"><label class="lab" for="nt">Others (optional)</label><textarea id="nt" maxlength="1000" placeholder="e.g. They forgot to clean the ceiling. Floor was spotless.">${esc(f.notes)}</textarea></div>
      <div id="aiAdd"></div>
      <div class="q"><span class="lab">Before and after photos (optional)</span><div class="photos small-ph">${["before", "after"].map((k) => `<div class="slot">${f.photos[k] ? `<div><img src="${f.photos[k]}" alt="${k} photo"><button class="x" data-px="${k}">Remove</button></div>` : `<label>📷 Add ${k}<input type="file" accept="image/*" data-ph="${k}" hidden></label>`}</div>`).join("")}</div></div>
      </div>
      <div class="card better"><h2>Would you like to help us with what could have been better?</h2><p class="small">Optional. Pick any that apply. CleanProof sets these as expectations for your next booking.</p>
      <div class="chips">${BETTER.filter((g) => g.id !== "damage").map((g) => { const n = g.opts.filter(([id]) => f.better.includes(id)).length; return `<button class="chip grp" data-bg="${g.id}" aria-pressed="${ui.betterOpen === g.id}">${g.label}${n ? ` <span class="cnt">${n}</span>` : ""}</button>`; }).join("")}</div>
      ${ui.betterOpen ? `<div class="sub-opts">${BETTER.find((g) => g.id === ui.betterOpen).opts.map(([id, l]) => `<button class="chip" data-bo="${id}" aria-pressed="${f.better.includes(id)}">${l}</button>`).join("")}</div>` : ""}
      <div class="q" style="margin:12px 0 0"><label class="lab" for="bt">Anything else that could be better? (optional)</label><textarea id="bt" maxlength="800" placeholder="e.g. The product smelled very strong and he couldn't reach the ceiling.">${esc(f.betterText)}</textarea></div>
      <div id="aiBetter"></div></div>
      <div class="card"><h2>Was anything damaged?</h2>
      <div class="chips"><button class="chip" data-dmg="no" aria-pressed="${f.damage.level === "none"}">No</button><button class="chip" data-dmg="yes" aria-pressed="${f.damage.level !== "none"}">Yes</button></div>
      ${f.damage.level !== "none" ? `<select id="da" style="margin-top:10px"><option value="">What was damaged?</option>${all.map((t) => `<option value="${t}" ${f.damage.area === t ? "selected" : ""}>${esc(labelOf(c, t, b))}</option>`).join("")}<option value="_other" ${f.damage.area === "_other" ? "selected" : ""}>Something else</option></select>
        <div class="note rose" style="margin-top:10px">Damage is a complaint, so it goes through <b>Help</b> on this booking, the usual complaint and refund path. It is not added to your preferences or your next booking.</div>` : ""}</div>
      <div class="sticky"><button class="btn violet block" id="next1" ${left ? "disabled" : ""}>${left ? `Confirm ${left} more task${left > 1 ? "s" : ""}` : "Next"}</button></div>`;
    const nt = $("#nt");
    const scan = () => {
      f.notes = nt.value;
      const found = extraMissedItems(f.notes, c).filter((x) => !all.includes(x.id));
      if (!$("#aiAdd") || !nt.isConnected) return;
      $("#aiAdd").innerHTML = found.length ? `<div class="ask"><p>From your note, these were not cleaned. Add them?</p><div class="chips">${found.map((x) => `<button class="chip" data-addx="${x.id}" data-l="${esc(x.label)}">+ ${esc(x.label)}</button>`).join("")}</div></div>` : "";
      $$("[data-addx]").forEach((x) => (x.onclick = () => { f.added.push(x.dataset.addx); f.labels[x.dataset.addx] = x.dataset.l; f.ticks[x.dataset.addx] = "missed"; f.record = null; save(); keepScroll(); }));
    };
    nt.oninput = () => { clearTimeout(scan.h); scan.h = setTimeout(scan, 300); };
    scan();
    const keep = () => { f.notes = nt.value; f.betterText = $("#bt").value; f.record = null; save(); keepScroll(); };
    $$("[data-ct]", v).forEach((x) => (x.onclick = () => { const t = x.dataset.ct, st = f.ticks[t]; if (!st) f.ticks[t] = "good"; else if (st === "good" || st === "partly") f.ticks[t] = "missed"; else if (st !== "unchecked") f.ticks[t] = "unchecked"; else delete f.ticks[t]; keep(); }));
    $("#allDone") && ($("#allDone").onclick = () => { all.forEach((t) => { if (!f.ticks[t]) f.ticks[t] = "good"; }); keep(); });
    $$("[data-nip]", v).forEach((x) => (x.onclick = () => { const t = x.dataset.nip; f.ticks[t] = f.ticks[t] === "not_in_package" ? "missed" : "not_in_package"; keep(); }));
    $$("[data-rm]", v).forEach((x) => (x.onclick = () => { f.added = f.added.filter((t) => t !== x.dataset.rm); delete f.ticks[x.dataset.rm]; keep(); }));
    const bt = $("#bt");
    const syncDamage = () => {};
    $$("[data-dmg]", v).forEach((x) => (x.onclick = () => { if (x.dataset.dmg === "no") f.damage = { level: "none", area: "" }; else f.damage.level = "slight"; keep(); }));
    const scanBetter = () => { if (!bt.isConnected || !$("#aiBetter")) return; f.betterText = bt.value; const fromText = analyseBetter([], f.betterText); $("#aiBetter").innerHTML = fromText.length ? `<div class="ask"><p>CleanProof understood:</p><ul class="list small">${fromText.map((e) => `<li>${esc(betterInfo(e.id).label)} → next time: ${esc(e.ask)}</li>`).join("")}</ul></div>` : ""; };
    bt.oninput = () => { clearTimeout(scanBetter.h); scanBetter.h = setTimeout(scanBetter, 300); };
    scanBetter();
    const keep2 = () => { f.notes = nt.value; f.betterText = bt.value; f.record = null; save(); keepScroll(); };
    $$("[data-bg]", v).forEach((x) => (x.onclick = () => { ui.betterOpen = ui.betterOpen === x.dataset.bg ? null : x.dataset.bg; keep2(); }));
    $$("[data-bo]", v).forEach((x) => (x.onclick = () => { const id = x.dataset.bo; f.better = f.better.includes(id) ? f.better.filter((y) => y !== id) : [...f.better, id]; syncDamage(); keep2(); }));
    $$("[data-ph]", v).forEach((x) => (x.onchange = () => { f.notes = nt.value; photoIn(x.files[0], (d) => { f.photos[x.dataset.ph] = d; save(); keepScroll(); }); }));
    $$("[data-px]", v).forEach((x) => (x.onclick = () => { delete f.photos[x.dataset.px]; keep(); }));
    $$("[data-demo]", v).forEach((x) => (x.onclick = () => { b.category = x.dataset.demo; b.visit = null; ui.stack.pop(); startFeedback(b.id); }));
    $("#da") && ($("#da").onchange = (e) => { f.damage.area = e.target.value; f.record = null; save(); });
    $("#next1").onclick = async () => {
      f.notes = nt.value; f.betterText = bt.value; f.record = null;
      if (f.damage.level !== "none" && !f.damage.area) { toast("Choose what was damaged."); return; }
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
      ${aiLine(f, r, ai)}</div>
      ${chainBox(b)}
      ${expectBox(b)}
      ${betterBox(b)}
      ${r.questions.map((q, i) => r.answered?.[i] ? "" : `<div class="ask"><p>${esc(q.text)}</p><div class="chips">${q.options.map((o, j) => `<button class="chip" data-ans="${i}" data-j="${j}">${esc(o)}</button>`).join("")}</div></div>`).join("")}
      <details class="card"><summary><b>Your record</b> <span class="small">· ${r.findings.length} tasks, open to check</span></summary><div style="margin-top:10px">${r.findings.map((x, i) => `<div class="find o-${x.outcome}"><span>${esc(x.label)}${/note|AI/.test(x.source) ? `<span class="src">from note</span>` : ""}</span><select data-fix="${i}" aria-label="Result for ${esc(x.label)}">${opts.map((o) => `<option value="${o}" ${o === x.outcome ? "selected" : ""}>${OUTCOME_LABEL[o]}</option>`).join("")}</select></div>`).join("")}</div></details>
      <div class="card"><h2>When should you book next?</h2>
      <p style="margin:0 0 8px">Suggested: around <b>${fmtShort(addDays(b.date, sug.days))}</b> <span class="small">(${sug.days} days)</span></p>
      <div class="chips days-chips">${[30, 45, 60].map((d) => `<button class="chip" data-days="${d}" aria-pressed="${!f.next.none && f.next.days === d}">${d} days${d === sug.days ? " ✓" : ""}</button>`).join("")}<button class="chip" data-days="0" aria-pressed="${!!f.next.none}">Not needed</button></div>
      ${f.next.none ? `<p class="small" style="margin:8px 0 0">No date set. We won't remind you.</p>` : `<button class="x" id="ics" style="color:var(--blue);margin-top:8px">Add a reminder to my calendar</button>`}</div>
      ${traceBox(visitTrace(b, sug))}
      <div class="sticky row"><button class="btn alt" id="b3">Back</button><button class="btn violet" id="n3">Next</button></div>`;
    $$("[data-days]", v).forEach((x) => (x.onclick = () => { const d = +x.dataset.days; f.next = d ? { days: d, date: addDays(b.date, d) } : { days: 0, date: null, none: true }; save(); keepScroll(); }));
    $$("[data-fix]", v).forEach((x) => (x.onchange = () => { const it = r.findings[+x.dataset.fix]; it.outcome = x.value; it.kind = KIND[x.value]; it.source = "you"; resummarise(r); f.next = null; save(); keepScroll(); }));
    $$("[data-ans]", v).forEach((x) => (x.onclick = () => answerQ(b, +x.dataset.ans, +x.dataset.j)));
    $$("[data-cf]", v).forEach((x) => (x.onclick = () => { (r.confirmed ||= {})[+x.dataset.cf] = true; save(); keepScroll(); }));
    $$("[data-cx]", v).forEach((x) => (x.onclick = () => { const d = $("details.card", v); if (d) { d.open = true; d.scrollIntoView({ block: "center" }); } }));
    $("#loadAI") && ($("#loadAI").onclick = () => { ui.useAI = true; keepScroll(); loadAI().then(async () => { ui.aiReading = true; keepScroll(); await runAnalysis(b); ui.aiReading = false; toast("Read again with the AI model."); keepScroll(); }).catch(() => { ui.useAI = false; ui.aiReading = false; keepScroll(); }); });
    $("#ics") && ($("#ics").onclick = () => ics(b));
    $("#b3").onclick = () => { s.step = 1; render(); };
    $("#n3").onclick = () => { bump("dateShown"); if (f.next?.none) bump("dateNone"); s.step = 3; render(); $("#view").scrollTop = 0; };
  } else {
    const r = f.record; const covered = r.findings.filter((x) => x.outcome === "good" || x.outcome === "partly");
    f.rating ||= { stars: 0, tags: [] };
    v.innerHTML = `${head}<div class="card"><h2>Rate your service</h2><p class="small">The app's usual rating. CleanProof does not change it.</p>
      <div class="starpick">${[1, 2, 3, 4, 5].map((n) => `<button data-star="${n}" class="${n <= f.rating.stars ? "on" : ""}" aria-label="${n} star${n > 1 ? "s" : ""}">★</button>`).join("")}</div>
      <p class="small" style="margin-top:12px">Your checklist is your own record of this visit. It is kept separate from this rating and is never shown as a score for the professional.</p></div>
      <div class="sticky row"><button class="btn alt" id="b4">Back</button><button class="btn teal" id="sub" ${f.rating.stars ? "" : "disabled"}>Submit</button></div>`;
    $$("[data-star]", v).forEach((x) => (x.onclick = () => { f.rating.stars = +x.dataset.star; render(); }));
    $("#b4").onclick = () => { s.step = 2; render(); };
    $("#sub").onclick = () => { f.submitted = true; S.bookings.filter((x) => x.status === "upcoming" && x.category === c).forEach((x) => (x.brief = makeBrief(c, x))); save(); ui.stack = [{ name: "record", id: b.id, fresh: true }]; render(); $("#view").scrollTop = 0; };
  }
}
// The AI step made visible: what you wrote -> what the AI read -> scope check -> you confirm.
// Optional in-browser AI model: clear states (off, downloading %, reading, done, could not load).
function aiLine(f, r, ai) {
  if (!f.notes.trim()) return `<p class="small" style="margin:8px 0 0">Read by CleanProof's rules. Write a note under Others to try the in-browser AI model.</p>`;
  if (r.usedModel) {
    const rows = Object.entries(r.modelOut || {});
    return `<p class="small" style="margin:8px 0 0">✓ Read by the rules and the AI model running in this browser (DeBERTa-v3 xsmall).</p>${rows.length ? `<ul class="list small">${rows.map(([c, o]) => `<li>"${esc(c)}" → ${esc(o.outcome ? OUTCOME_LABEL[o.outcome] || o.outcome : "no task outcome")} <span class="muted">(${Math.round(o.score * 100)}% sure)</span></li>`).join("")}</ul>` : ""}`;
  }
  if (ai.state === "loading") return `<div class="ai-load"><span>Downloading the AI model to this browser… ${ai.pct}%</span><div class="bar"><i style="width:${ai.pct}%"></i></div><span class="small">About 40 MB, only the first time. Your note never leaves this phone.</span></div>`;
  if (ui.aiReading) return `<p class="small" style="margin:8px 0 0">The AI model is reading your note…</p>`;
  if (ai.state === "error") return `<p class="small" style="margin:8px 0 0;color:var(--rose)">The AI model could not load on this network or browser<span class="muted" title="${esc(ai.error || "")}"> (download blocked or too slow)</span>, so your note was read by the rules only. Nothing is lost. <button class="x" id="loadAI" style="color:var(--violet)">Try again</button></p>`;
  return `<p class="small" style="margin:8px 0 0">Read by CleanProof's rules. <button class="x" id="loadAI" style="color:var(--violet)">Also read it with the in-browser AI model</button> <span class="muted">(about 40 MB, first time only)</span></p>`;
}
function chainBox(b) {
  const f = b.visit, r = f.record, c = b.category;
  const items = r.findings.filter((x) => x.quotes?.length && /note|AI/.test(x.source || ""));
  if (!items.length) return "";
  r.confirmed ||= {};
  const inPkg = (x) => { const a = CATEGORIES[c].areas.find((y) => y.id === x.area); return f.tasks.includes(x.area) || (a && !a.extra); };
  return `<div class="card chain"><h3>How your note was read</h3>${items.map((x) => { const i = r.findings.indexOf(x); return `<div class="link">
    <div><span class="k">You wrote</span> "${esc(x.quotes[0].replace(/[.!]+$/, ""))}"</div>
    <div><span class="k">AI read</span> ${esc(x.label)}: ${OUTCOME_LABEL[x.outcome].toLowerCase()} <span class="small">(${r.usedModel ? "rules + in-browser model" : "rules"})</span></div>
    <div><span class="k">Scope</span> ${x.outcome === "damage" ? "Damage: goes to Help, not your next booking" : inPkg(x) ? "In your package" : "Not in your package: listed only"}</div>
    <div class="row-c">${r.confirmed[i] ? `<span class="ok">✓ You confirmed</span>` : `<button class="mini" data-cf="${i}">✓ Right</button><button class="mini" data-cx="${i}">Change</button>`}</div></div>`; }).join("")}</div>`;
}
function betterBox(b) {
  const e = b.visit.record?.better || [];
  if (!e.length) return "";
  return `<div class="card"><h3>Set for your next visit</h3><ul class="list small">${e.map((x) => `<li>${esc(x.ask)} <span class="muted">· from ${x.source === "text" ? "your words" : esc(x.from.toLowerCase())}</span></li>`).join("")}</ul></div>`;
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
  if (r.better?.length) steps.push(["analyse_feedback", `${(f.better || []).length} option${(f.better || []).length === 1 ? "" : "s"} picked${f.betterText?.trim() ? " + your words" : ""}`, `${r.better.length} expectation${r.better.length > 1 ? "s" : ""} set for next time`]);
  steps.push(["check_conflicts", r.questions.length ? `${r.questions.length} question${r.questions.length > 1 ? "s" : ""} where ticks and note disagree` : "ticks and note agree"]);
  if (b.priorities?.length) { const ex = compareExpectations(b.priorities, r.findings, f.labels); steps.push(["compare_expectations", `${ex.filter((e) => e.met).length} of ${ex.length} priorities met`]); }
  steps.push(["suggest_next", `${sug.days} days`, sug.reason]);
  return steps;
}
function resummarise(r) { r.summary = summarise(r.findings, r.flags); if (r.better?.length) r.summary.push(`For next time: ${r.better.length} expectation${r.better.length > 1 ? "s" : ""} set from your feedback.`); }
function keepScroll() { const y = $("#view").scrollTop; render(); $("#view").scrollTop = y; }
async function runAnalysis(b) {
  const f = b.visit;
  const ticks = Object.fromEntries(Object.entries(f.ticks).filter(([, v]) => v !== "unchecked"));
  const visit = { category: b.category, ticks, labels: f.labels, notes: f.notes, damage: f.damage.area === "_other" ? { level: "none", area: "" } : { ...f.damage } };
  let model = null;
  if (ui.useAI && aiStatus().state === "ready" && f.notes.trim()) { try { model = await readNotesWithAI(f.notes); } catch { model = null; } }
  f.record = analyseVisit(visit, { model });
  f.record.modelOut = model || null;
  f.record.findings.forEach((x) => { if (f.labels[x.area]) x.label = f.labels[x.area]; });
  f.record.summary = summarise(f.record.findings, f.record.flags);
  f.record.better = analyseBetter(f.better || [], f.betterText || "").filter((e) => betterInfo(e.id)?.group !== "damage");
  if (f.record.better.length) f.record.summary.push(`For next time: ${f.record.better.length} expectation${f.record.better.length > 1 ? "s" : ""} set from your feedback (${f.record.better.slice(0, 2).map((e) => betterInfo(e.id).label.toLowerCase()).join(", ")}${f.record.better.length > 2 ? "…" : ""}).`);
  f.record.answered = {}; f.record.usedModel = !!model; f.next = null;
  save();
}
function answerQ(b, i, j) {
  const r = b.visit.record, q = r.questions[i];
  r.answered[i] = q.options[j];
  if (q.area) { const x = r.findings.find((y) => y.area === q.area); if (x && q.map[j] !== "unsure_scope") { x.outcome = q.map[j]; x.kind = KIND[q.map[j]]; x.source = "you"; } }
  else if (q.outcome) { const area = q.map[j]; const x = r.findings.find((y) => y.area === area); if (x) { x.outcome = q.outcome; x.kind = KIND[q.outcome]; x.source = "you"; } else r.findings.push({ area, label: labelOf(b.category, area, b), outcome: q.outcome, kind: KIND[q.outcome], source: "you", quotes: [], why: [] }); }
  resummarise(r); b.visit.next = null; save(); keepScroll();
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
  v.innerHTML = `${s.fresh ? `<div class="done-hero"><div class="big">✓</div><h1>Thanks! Your next visit is personalised</h1><p class="muted">${B.focus.length ? `${B.focus.length} focus area${B.focus.length > 1 ? "s" : ""}` :  "Same standard as this time"}${B.addons.length ? ` (${B.addons.length} outside your package, listed only)` : ""}, saved for your next ${CATEGORIES[c].label.toLowerCase()} cleaning.</p></div>` : ""}
  <div class="card"><div class="bk"><span class="ic c-${c}">${ICON[c]}</span><div class="info"><b>${NAME[c]}</b><span class="small">${fmt(b.date)}${f.rating?.stars ? ` · <span class="stars">${stars(f.rating.stars)}</span>` : ""}</span></div></div></div>
  ${groups.map(([t, fn, cls]) => { const xs = r.findings.filter(fn); return xs.length ? `<div class="card"><h3><span class="pill-tag ${cls}">${t}</span> <span class="small">${xs.length}</span></h3><div class="tasks">${xs.map((x) => `<span class="task">${esc(x.label)}${x.outcome === "damage" ? " · damaged" : x.outcome === "remains" ? " · marks remain" : ""}</span>`).join("")}</div></div>` : ""; }).join("")}
  ${f.photos?.before || f.photos?.after ? `<div class="photos" style="margin-bottom:12px">${["before", "after"].map((k) => f.photos[k] ? `<div class="slot"><div><img src="${f.photos[k]}" alt="${k} photo"><span class="small">${k}</span></div></div>` : "").join("")}</div>` : ""}
  ${expectBox(b)}
  ${betterBox(b)}
  ${f.next?.none ? `<div class="note">No next date set. You chose "Not needed".</div>` : ""}${f.next && !f.next.none ? `<div class="note green">Next ${CATEGORIES[c].label.toLowerCase()} cleaning suggested around <b>${fmt(f.next.date)}</b> (${f.next.days} days).</div>` : ""}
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
  const br = b.brief; setTitle("My home notes");
  const secs = SECTIONS.map(([id, t]) => [id, t, br.items.filter((i) => i.section === id)]).filter((x) => x[2].length);
  if (s.pro) {
    v.innerHTML = `<div class="pro"><p>Hello! A few notes about my home for today's ${CATEGORIES[b.category].label.toLowerCase()} cleaning.</p>${secs.map(([, t, its]) => its.some((i) => i.on) ? `<h3>${t}</h3><ul>${its.filter((i) => i.on).map((i) => `<li>${esc(i.text)}</li>`).join("")}</ul>` : "").join("")}<p class="foot">Notes about my home, shared by me. Only the work in the booked service is expected. Thank you!</p></div>
      <div class="sticky row"><button class="btn alt" id="ed">Edit</button><button class="btn blue" id="cp">Copy</button></div>`;
  } else {
    v.innerHTML = `<div class="card fit"><div class="fit-head"><div><h2>Share with this booking</h2><p class="small" style="margin:0">${b.share ? "On. These notes would go with your next booking. In this demo nothing is sent." : "Off. Nothing is shared unless you turn this on."}</p></div><label class="switch-ui"><input type="checkbox" id="share" ${b.share ? "checked" : ""}><span></span></label></div></div>
      <p class="small">Your notes about your home. Untick or edit any line.</p>
      <div class="card">${secs.length ? secs.map(([, t, its]) => `<div class="bsec"><h3>${t}</h3>${its.map((i) => `<div class="bitem ${i.on ? "" : "off"}"><input type="checkbox" data-on="${i.id}" ${i.on ? "checked" : ""} aria-label="Include this line"><div><span class="txt" contenteditable="true" data-txt="${i.id}">${esc(i.text)}</span><span class="why">${esc(i.why)}</span></div></div>`).join("")}</div>`).join("") : `<p class="empty">No notes yet. Answer the home questions or record a visit first.</p>`}</div>
      <div class="sticky row"><button class="btn alt" id="rf">Refresh</button><button class="btn blue" id="pv">Preview</button></div>`;
  }
  $$("[data-on]", v).forEach((x) => (x.onchange = () => { br.items.find((i) => i.id === x.dataset.on).on = x.checked; save(); keepScroll(); }));
  $$("[data-txt]", v).forEach((x) => (x.onblur = () => { const it = br.items.find((i) => i.id === x.dataset.txt); const t = x.textContent.trim(); if (t) { it.text = t; save(); } }));
  $("#share") && ($("#share").onchange = (e) => { b.share = e.target.checked; bump(b.share ? "shareOn" : "shareOff"); toast(b.share ? "Sharing on. In this demo nothing is sent." : "Not shared."); keepScroll(); });
  $("#pv") && ($("#pv").onclick = () => { s.pro = true; render(); $("#view").scrollTop = 0; });
  $("#ed") && ($("#ed").onclick = () => { s.pro = false; render(); });
  $("#rf") && ($("#rf").onclick = () => { b.brief = makeBrief(b.category, b); save(); toast("Updated from your latest records."); render(); });
  $("#cp") && ($("#cp").onclick = async () => { try { await navigator.clipboard.writeText(briefText(br)); toast("Copied."); } catch { toast("Copy is blocked here."); } });
}

// ================= ACCOUNT =================
const ACCT = [["profile", "Profile"], ["home", "My home"], ["works", "What works"]];
const NOTICE = [["Leaking tap", "Plumbing"], ["AC not cooling", "AC service"], ["Pests", "Pest control"], ["Switch or light not working", "Electrician"], ["Damp or peeling wall", "Painting"], ["Water purifier", "Water purifier service"], ["Furniture repair", "Carpenter"], ["Appliance repair", "Appliance repair"]];
const PROFILE = [["name", "Full name", "text", "e.g. Asha Rao"], ["phone", "Mobile number", "tel", "10-digit number"], ["flat", "House / flat no.", "text", "e.g. B-402"], ["area", "Area and street", "text", "e.g. HSR Layout, 27th Main"], ["city", "City", "text", "e.g. Bengaluru"], ["pin", "PIN code", "text", "6 digits"]];
function tabAccount(v) {
  setTitle("Account");
  const sub = ui.acct; let body = "";
  const catChips = (c) => `<div class="chips" style="margin-bottom:12px">${ORDER.map((k) => `<button class="chip" data-ac="${k}" aria-pressed="${c === k}">${ICON[k]} ${CATEGORIES[k].label}</button>`).join("")}</div>`;
  if (sub === "profile") {
    const P = S.profile, filled = PROFILE.some(([k]) => P[k]);
    const editing = ui.profEdit || !filled;
    body = editing ? `<div class="card"><h2>Your details</h2><p class="small">Kept only on this phone. Use made-up details for testing.</p>
        ${PROFILE.map(([k, l, t, ph]) => `<div class="q"><label class="lab" for="p_${k}">${l}</label><input type="${t === "tel" ? "tel" : "text"}" id="p_${k}" data-pf="${k}" maxlength="80" placeholder="${ph}" value="${esc(P[k] || "")}"></div>`).join("")}
        <button class="btn violet block" id="psave">Save details</button></div>`
      : `<div class="card"><div class="card-head"><h2>Your details</h2>${penBtn('id="pedit"', "Edit details")}</div>
        <div class="bk"><span class="ic avatar">${esc((P.name || "?").trim()[0] || "?").toUpperCase()}</span><div class="info"><b>${esc(P.name || "No name yet")}</b><span class="small">${esc(P.phone || "No number yet")}</span></div></div>
        <div class="room-view" style="margin-top:10px"><div class="rv"><span>Address</span><b>${esc([P.flat, P.area].filter(Boolean).join(", ") || "Not added")}</b></div><div class="rv"><span>City</span><b>${esc([P.city, P.pin].filter(Boolean).join(" ") || "Not added")}</b></div></div></div>`;
    body += `<div class="card"><h2>Your data</h2><p class="small">${S.bookings.length} booking${S.bookings.length === 1 ? "" : "s"}. Keeping records: <b>${S.consent === true ? "on" : S.consent === false ? "only for now" : "not chosen"}</b>.</p>
      <div class="row">${S.consent !== true ? `<button class="btn teal" id="keep">Keep records</button>` : ""}<button class="btn alt" id="exp">Download</button><label class="btn alt" style="text-align:center;cursor:pointer">Load<input type="file" id="imp" accept="application/json" hidden></label></div>
      <button class="btn rose block" id="wipe" style="margin-top:10px">Delete everything</button></div>
      <div class="card"><h2>Sample home</h2><p class="small">A made-up home with past cleanings, to see how CleanProof learns. It replaces what is on this phone.</p><button class="btn amber block" id="sample">Load sample home</button></div>`;
  } else if (sub === "home") {
    const r = ROOMS.find((x) => x.id === ui.room) || ROOMS[0];
    const done = (x) => x.qs.some((q) => S.rooms[x.id]?.[q.id]);
    body = `<p class="small" style="margin:0 0 10px">Tell us what your home is made of, room by room. Saved once, on this phone. You choose when to share it with a booking.</p>
      <div class="chips room-tabs">${ROOMS.map((x) => `<button class="chip" data-room="${x.id}" aria-pressed="${ui.room !== "noticed" && x.id === r.id}">${x.icon} ${x.label}${done(x) ? " ✓" : ""}</button>`).join("")}<button class="chip" data-room="noticed" aria-pressed="${ui.room === "noticed"}">📝 Things I noticed${(S.noticed || []).length ? ` (${S.noticed.length})` : ""}</button></div>
      ${ui.room === "noticed" ? noticedBlock() : `<div class="card">${roomBlock(r, r.qs)}</div>`}`;
  } else if (sub === "works") {
    const c = ui.acctCat, L = learned(c), ed = ui.worksEdit;
    const li = (k, a, txt) => a.length ? `<ul>${a.map((f) => `<li>${txt(f)}${ed ? ` <button class="x rm" data-hide="${esc(k + "|" + lkey(f))}" aria-label="Remove">✕</button>` : ""}</li>`).join("")}</ul>` : `<p class="empty">Nothing yet.</p>`;
    const hidden = (S.hide?.[c] || []).length;
    body = `${catChips(c)}<div class="card-head"><p class="small" style="margin:0">Learned from ${L.visits} visit${L.visits === 1 ? "" : "s"}.${ed ? " Tap ✕ to remove anything that is wrong." : ""}</p>${ed ? "" : penBtn('id="wedit"', "Edit what works")}</div>
      <div class="box keep"><h3>Keep doing</h3>${li("keep", L.keep, (f) => `<b>${esc(f.label)}</b> · covered ${f.goods} of ${f.total}`)}</div>
      <div class="box focus"><h3>Needs focus</h3>${ed ? (L.focus.length || L.improving.length ? li("focus", L.focus, (f) => `<b>${esc(f.label)}</b>`).replace(/<p class="empty">.*?<\/p>/, "") + li("improving", L.improving, (f) => `<b>${esc(f.label)}</b> · better last time`).replace(/<p class="empty">.*?<\/p>/, "") : `<p class="empty">Nothing yet.</p>`) : li("focus", [...L.focus, ...L.improving], (f) => `<b>${esc(f.label)}</b> · ${L.improving.includes(f) ? "better last time" : OUTCOME_LABEL[f.lastOutcome].toLowerCase()}${f.issues > 1 ? `, ${f.issues} of ${f.total} visits` : ""}`)}</div>
      <div class="box care"><h3>Take care</h3>${li("care", L.care, (x) => esc(x.short || x.text))}</div>
      <div class="box scope"><h3>Not in package</h3>${li("scope", L.scope, (f) => esc(f.label))}</div>
      ${ed ? `${hidden ? `<button class="btn alt block" id="wreset" style="margin-bottom:8px">Bring back ${hidden} removed item${hidden > 1 ? "s" : ""}</button>` : ""}<button class="btn violet block" id="wsave">Save</button>` : ""}`;
  } else if (sub === "data") {
    body = `<div class="card"><h2>On this phone</h2><p class="small">${S.bookings.length} booking${S.bookings.length === 1 ? "" : "s"}. Keeping records: <b>${S.consent === true ? "on" : S.consent === false ? "only for now" : "not chosen"}</b>.</p>
      <div class="row">${S.consent !== true ? `<button class="btn teal" id="keep">Keep records</button>` : ""}<button class="btn alt" id="exp">Download</button><label class="btn alt" style="text-align:center;cursor:pointer">Load<input type="file" id="imp" accept="application/json" hidden></label></div>
      <button class="btn rose block" id="wipe" style="margin-top:10px">Delete everything</button></div>
      <div class="card"><h2>Sample home</h2><p class="small">A made-up home with past cleanings, to see how CleanProof learns. It replaces what is on this phone.</p><button class="btn amber block" id="sample">Load sample home</button></div>`;
  }
  v.innerHTML = `<div class="seg">${ACCT.map(([id, t]) => `<button data-acct="${id}" aria-pressed="${sub === id}">${t}</button>`).join("")}</div>${body}`;
  bindConsent(v);
  $$("[data-acct]", v).forEach((x) => (x.onclick = () => { ui.acct = x.dataset.acct; render(); $("#view").scrollTop = 0; }));
  $$("[data-ac]", v).forEach((x) => (x.onclick = () => { ui.acctCat = x.dataset.ac; render(); }));
  $$("[data-room]", v).forEach((x) => (x.onclick = () => { ui.room = x.dataset.room; render(); }));
  $$("[data-nt]", v).forEach((x) => (x.onclick = () => addNoticed(x.dataset.nt)));
  $("#ntadd") && ($("#ntadd").onclick = () => addNoticed($("#ntx").value));
  $("#ntx") && ($("#ntx").onkeydown = (e) => { if (e.key === "Enter") addNoticed(e.target.value); });
  $$("[data-ntrm]", v).forEach((x) => (x.onclick = () => { S.noticed.splice(+x.dataset.ntrm, 1); save(); keepScroll(); }));
  $("#wedit") && ($("#wedit").onclick = () => { ui.worksEdit = true; keepScroll(); });
  $("#wsave") && ($("#wsave").onclick = () => { ui.worksEdit = false; save(); toast("Saved. Your next bundle uses this."); keepScroll(); });
  $("#wreset") && ($("#wreset").onclick = () => { delete (S.hide ||= {})[ui.acctCat]; save(); keepScroll(); });
  $$("[data-hide]", v).forEach((x) => (x.onclick = () => { const h = ((S.hide ||= {})[ui.acctCat] ||= []); h.push(x.dataset.hide); save(); keepScroll(); }));
  bindRooms(v);
  $("#psave") && ($("#psave").onclick = () => { $$("[data-pf]", v).forEach((i) => (S.profile[i.dataset.pf] = i.value.trim())); if (!S.profile.name) { toast("Please add your name."); return; } if (S.profile.phone && !/^\+?[\d\s-]{8,16}$/.test(S.profile.phone)) { toast("Please check the mobile number (digits only)."); return; } ui.profEdit = false; save(); toast("Details saved."); render(); $("#view").scrollTop = 0; });
  $("#pedit") && ($("#pedit").onclick = () => { ui.profEdit = true; render(); $("#view").scrollTop = 0; });
  $("#keep") && ($("#keep").onclick = () => { S.consent = true; save(); toast("Records kept on this phone."); render(); });
  $("#exp") && ($("#exp").onclick = () => download(`cleanproof-data-${today()}.json`, JSON.stringify(S, null, 2), "application/json"));
  $("#imp") && ($("#imp").onchange = async (e) => { try { const d = JSON.parse(await e.target.files[0].text()); if (!Array.isArray(d.bookings)) throw 0; S = { ...blank(), ...d }; save(); toast("Loaded."); render(); } catch { toast("That file is not CleanProof data."); } });
  $("#wipe") && ($("#wipe").onclick = (e) => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = "Tap again to delete everything"; return; } localStorage.removeItem(KEY); S = blank(); ui.stack = []; toast("Everything deleted."); render(); });
  $("#sample") && ($("#sample").onclick = () => loadSample());
}
onAI(() => { const s = top(); if (s?.name === "feedback" && s.step === 2) keepScroll(); });

function noticedBlock() {
  const list = S.noticed || [];
  return `<div class="card"><div class="card-head"><h3>📝 Things I noticed</h3></div><p class="small" style="margin-top:0">Spotted something at home? Note it here so you don't forget. Nothing is booked.</p>
    <div class="chips">${NOTICE.map(([t]) => `<button class="chip" data-nt="${esc(t)}">+ ${esc(t)}</button>`).join("")}</div>
    <div class="row" style="margin-top:10px"><input type="text" id="ntx" maxlength="80" placeholder="Or type it, e.g. Geyser making noise"><button class="btn alt" id="ntadd" style="flex:none">Add</button></div>
    ${list.length ? `<ul class="noticed">${list.map((n, i) => `<li><div><b>${esc(n.text)}</b><span class="small">Noted ${fmt(n.date)}${n.svc ? ` · <span class="pill-tag pt-slate">UC offers: ${esc(n.svc)}</span>` : ""}</span></div><button class="x rm" data-ntrm="${i}" aria-label="Remove">✕</button></li>`).join("")}</ul>` : `<p class="empty">Nothing noted yet.</p>`}</div>`;
}
const addNoticed = (t) => { t = t.trim(); if (!t) return; const m = NOTICE.find(([k]) => k.toLowerCase() === t.toLowerCase()); (S.noticed ||= []).unshift({ text: t, date: today(), svc: m ? m[1] : "" }); save(); toast("Noted."); keepScroll(); };

// ================= sample home (made up, and labelled so) =================
function loadSample() {
  const keep = S.consent;
  S = blank(); S.consent = keep; S.sample = true;
  S.rooms.bathroom = { floor: "Marble", walls: "Matt or rough tiles", taps: "Shiny chrome", hard_water: "Yes", glass: "Yes" };
  S.rooms.living = { floor: "Vitrified tile", sofa_material: "Fabric", sofa_colour: "Light", rug: "Wool", furniture: "Polished wood" };
  S.rooms.household = { kids: "Yes", pets: "No", smell: "Yes" };
  S.profile = { name: "Sample User", phone: "9800000000", flat: "A-101", area: "Sample Street", city: "Bengaluru" };
  const all = (cat, st) => Object.fromEntries(taskList(cat).map((a) => [a.id, st]));
  const mk = (category, ago, ticks, notes, rating, damage = { level: "none", area: "" }, added = [], priorities = [], followup = null, better = []) => {
    const date = addDays(today(), -ago);
    const b = { id: uid(), category, date, status: "done", pkg: "standard", addons: [], priorities, created: date, visit: { tasks: taskList(category).map((a) => a.id), ticks, labels: {}, added, damage, notes, photos: {}, rating, submitted: true, followup: followup && { answer: followup, date: addDays(today(), -ago + 55) } } };
    b.visit.record = analyseVisit({ category, ticks, labels: {}, notes, damage });
    b.visit.better = better; b.visit.record.better = analyseBetter(better, "");
    b.visit.record.answered = {};
    const sg = suggestNext(b.visit.record.findings); b.visit.next = { days: sg.days, date: addDays(date, sg.days) };
    return b;
  };
  S.bookings = [
    mk("bathroom", 95, { ...all("bathroom", "good"), taps: "partly", glass: "missed", hard_water: "missed", exhaust: "not_in_package" }, "White marks are still there on the taps and shower glass.", { stars: 4, tags: ["Polite"] }, undefined, [], ["taps", "glass", "floor"], "uc"),
    mk("bathroom", 40, { ...all("bathroom", "good"), hard_water: "missed", exhaust: "not_in_package", ceiling: "missed" }, "Wall tiles looked much better. Hard water marks on the taps did not come off again. They forgot to clean the ceiling.", { stars: 3, tags: ["On time"] }, { level: "slight", area: "taps" }, ["ceiling"], ["hard_water", "wall_tiles"], null, ["harsh_scrub", "scratch", "ladder", "strong_smell"]),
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
