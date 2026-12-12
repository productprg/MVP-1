// CleanProof engine: pure functions, no DOM. Runs in the browser and in Node tests.
// It reads what the customer ticks and types, and turns it into a record, a learned profile and a next-visit brief.

// ---------------- knowledge base ----------------
export const CATEGORIES = {
  bathroom: {
    label: "Bathroom",
    areas: [
      { id: "floor", label: "Floor", keys: ["floor", "flooring", "fars", "farsh"] },
      { id: "toilet", label: "Toilet", keys: ["toilet", "commode", "wc", "western seat", "toilet seat", "pot"] },
      { id: "basin", label: "Washbasin", keys: ["washbasin", "wash basin", "basin", "sink"] },
      { id: "wall_tiles", label: "Wall tiles", keys: ["wall tile", "wall tiles", "walls", "wall", "tiles", "tile", "grout"] },
      { id: "taps", label: "Taps and fittings", keys: ["tap", "taps", "faucet", "fittings", "fixtures", "chrome", "shower head", "showerhead", "nal"] },
      { id: "glass", label: "Shower glass", keys: ["glass", "shower glass", "partition", "shower door", "screen"] },
      { id: "hard_water", label: "Hard-water marks", keys: ["hard water", "hard-water", "white marks", "white spots", "scale", "limescale", "salt marks", "deposits", "khara pani"] },
      { id: "mirror", label: "Mirror", keys: ["mirror"] },
      { id: "exhaust", label: "Exhaust fan", keys: ["exhaust", "exhaust fan", "vent"] },
      { id: "drain", label: "Drain", keys: ["drain", "jali", "outlet"] },
      { id: "ceiling", label: "Ceiling and corners", keys: ["ceiling", "cobweb", "cobwebs", "corners", "jaale"], extra: true },
      { id: "door", label: "Door", keys: ["door", "door handle"], extra: true },
      { id: "window", label: "Window", keys: ["window", "ventilator"], extra: true },
    ],
  },
  kitchen: {
    label: "Kitchen",
    areas: [
      { id: "counter", label: "Countertop", keys: ["counter", "countertop", "platform", "slab", "top"] },
      { id: "sink", label: "Sink", keys: ["sink", "basin"] },
      { id: "stove", label: "Stove / hob", keys: ["stove", "hob", "gas", "burner", "cooktop", "chulha"] },
      { id: "chimney", label: "Chimney (outside)", keys: ["chimney", "hood", "filter"] },
      { id: "cabinets_out", label: "Cabinets (outside)", keys: ["cabinet", "cabinets", "shutter", "shutters", "drawer", "drawers", "cupboard", "cupboards"] },
      { id: "cabinets_in", label: "Cabinets (inside)", keys: ["cabinets inside", "cabinet inside", "cupboards inside", "inside cabinet", "inside the cabinet", "inside cabinets", "inside the cabinets", "inside cupboard", "inside the cupboard", "shelves", "shelf"] },
      { id: "tiles", label: "Wall tiles", keys: ["tile", "tiles", "backsplash", "wall", "walls", "grease on wall"] },
      { id: "floor", label: "Floor", keys: ["floor", "flooring"] },
      { id: "appliances", label: "Appliances (outside)", keys: ["fridge", "refrigerator", "microwave", "oven", "appliance", "appliances"] },
      { id: "windows", label: "Window and grill", keys: ["window", "windows", "grill", "grille", "jali"] },
      { id: "ceiling", label: "Ceiling", keys: ["ceiling", "cobweb", "cobwebs"], extra: true },
      { id: "chimney_in", label: "Chimney (inside)", keys: ["inside of the chimney", "inside the chimney", "chimney inside", "chimney filter", "filters"], extra: true },
    ],
  },
  sofa: {
    label: "Sofa",
    areas: [
      { id: "seats", label: "Seat cushions", keys: ["seat", "seats", "cushion", "cushions"] },
      { id: "back", label: "Backrest", keys: ["back", "backrest", "back rest"] },
      { id: "arms", label: "Armrests", keys: ["arm", "arms", "armrest", "armrests", "handle", "handles"] },
      { id: "stains", label: "Stains", keys: ["stain", "stains", "spot", "spots", "patch", "patches", "daag", "mark", "marks"] },
      { id: "smell", label: "Smell", keys: ["smell", "odour", "odor", "stink", "fragrance", "badbu"] },
      { id: "gaps", label: "Gaps and corners", keys: ["gap", "gaps", "corner", "corners", "crevice", "under", "underneath", "below"] },
      { id: "drying", label: "Drying time", keys: ["wet", "damp", "dry", "drying", "dried", "moist"] },
    ],
  },
  carpet: {
    label: "Carpet",
    areas: [
      { id: "surface", label: "Surface dust", keys: ["dust", "surface", "vacuum", "vacuumed", "top"] },
      { id: "stains", label: "Stains", keys: ["stain", "stains", "spot", "spots", "mark", "marks", "daag"] },
      { id: "edges", label: "Edges and fringe", keys: ["edge", "edges", "border", "fringe", "corners"] },
      { id: "smell", label: "Smell", keys: ["smell", "odour", "odor", "badbu"] },
      { id: "drying", label: "Drying time", keys: ["wet", "damp", "dry", "drying", "dried"] },
      { id: "underside", label: "Underside", keys: ["underside", "under", "below", "back side"], extra: true },
    ],
  },
  mattress: {
    label: "Mattress",
    areas: [
      { id: "top", label: "Top side", keys: ["top", "top side", "surface", "upper side"] },
      { id: "sides", label: "Sides and edges", keys: ["side", "sides", "edge", "edges", "border"] },
      { id: "stains", label: "Stains", keys: ["stain", "stains", "spot", "spots", "patch", "patches", "daag", "mark", "marks"] },
      { id: "dust", label: "Dust and mites", keys: ["dust", "mites", "vacuum", "vacuumed", "allergy"] },
      { id: "smell", label: "Smell", keys: ["smell", "odour", "odor", "badbu"] },
      { id: "drying", label: "Drying time", keys: ["wet", "damp", "dry", "drying", "dried"] },
      { id: "bottom", label: "Bottom side", keys: ["bottom", "underside", "other side", "flip", "flipped"], extra: true },
    ],
  },
  home: {
    label: "Full home",
    areas: [
      { id: "floors", label: "Floors", keys: ["floor", "floors", "flooring", "mopping", "mop"] },
      { id: "bathrooms", label: "Bathrooms", keys: ["bathroom", "bathrooms", "toilet", "washroom"] },
      { id: "kitchen", label: "Kitchen", keys: ["kitchen", "stove", "counter", "platform"] },
      { id: "windows", label: "Windows and glass", keys: ["window", "windows", "glass", "grill", "grille"] },
      { id: "fans", label: "Fans and lights", keys: ["fan", "fans", "light", "lights", "ceiling fan"] },
      { id: "switches", label: "Switchboards", keys: ["switch", "switches", "switchboard", "switchboards"] },
      { id: "doors", label: "Doors and handles", keys: ["door", "doors", "handle", "handles"] },
      { id: "cobwebs", label: "Cobwebs and corners", keys: ["cobweb", "cobwebs", "jala", "jaale", "corner", "corners", "ceiling"] },
      { id: "balcony", label: "Balcony", keys: ["balcony", "terrace"] },
      { id: "furniture", label: "Furniture dusting", keys: ["furniture", "dust", "dusting", "table", "bed", "wardrobe", "almirah"] },
    ],
  },
};

export const STATUS = [
  { id: "good", label: "Covered", tone: "good" },
  { id: "partly", label: "Partly", tone: "mid" },
  { id: "missed", label: "Not covered", tone: "bad" },
  { id: "not_in_package", label: "Not in my package", tone: "info" },
];

// Home questions, asked once before booking. Options keep it fast; "not sure" is always allowed.
export const HOME_QUESTIONS = {
  bathroom: [
    { id: "floor", q: "What is the bathroom floor made of?", opts: ["Ceramic or vitrified tile", "Anti-skid tile", "Marble", "Granite or other stone", "Not sure"] },
    { id: "walls", q: "What are the walls?", opts: ["Shiny tiles", "Matt or rough tiles", "Paint", "Stone", "Not sure"] },
    { id: "taps", q: "What finish do the taps have?", opts: ["Shiny chrome", "Black, gold or coated", "Steel", "Not sure"] },
    { id: "hard_water", q: "Do you get white hard-water marks?", opts: ["Yes", "No", "Not sure"] },
    { id: "glass", q: "Is there a glass shower partition?", opts: ["Yes", "No"] },
  ],
  kitchen: [
    { id: "counter", q: "What is the countertop made of?", opts: ["Granite", "Marble", "Quartz", "Steel", "Tile or laminate", "Not sure"] },
    { id: "cabinets", q: "What are the cabinet doors?", opts: ["Laminate", "Glossy acrylic", "Wood or veneer", "Painted", "Not sure"] },
    { id: "chimney", q: "Is there a chimney?", opts: ["Yes", "No"] },
    { id: "oil", q: "How much oily cooking happens?", opts: ["Daily", "Sometimes", "Rarely"] },
  ],
  sofa: [
    { id: "material", q: "What is the sofa made of?", opts: ["Fabric", "Velvet", "Leather", "Faux leather or rexine", "Suede", "Not sure"] },
    { id: "colour", q: "What colour is it?", opts: ["Light", "Dark", "Mixed or patterned"] },
    { id: "covers", q: "Do the covers come off?", opts: ["Yes", "No", "Not sure"] },
    { id: "kids_pets", q: "Kids or pets at home?", opts: ["Kids", "Pets", "Both", "Neither"] },
  ],
  carpet: [
    { id: "material", q: "What is the carpet made of?", opts: ["Wool", "Synthetic", "Silk or hand-made", "Not sure"] },
    { id: "colour", q: "What colour is it?", opts: ["Light", "Dark", "Mixed or patterned"] },
  ],
  mattress: [
    { id: "type", q: "What type of mattress?", opts: ["Foam", "Spring", "Coir", "Not sure"] },
    { id: "stains", q: "Any old stains on it?", opts: ["Yes", "No"] },
  ],
  home: [
    { id: "floor", q: "What are most floors made of?", opts: ["Vitrified tile", "Marble", "Wood or laminate", "Kota or mosaic stone", "Mixed"] },
    { id: "pets", q: "Pets at home?", opts: ["Yes", "No"] },
    { id: "smell", q: "Anyone sensitive to strong smells or dust?", opts: ["Yes", "No"] },
    { id: "fragile", q: "Fragile or costly items in the rooms?", opts: ["Yes", "No"] },
  ],
};

// Surface-care notes. Phrased as care requests and questions, never as cleaning recipes.
const CARE = [
  { when: (h) => /marble/i.test(h.bathroom?.floor || "") || /marble/i.test(h.home?.floor || ""), cat: ["bathroom", "home"], text: "The floor is marble. Acid-based cleaners can harm marble. Please check the product is safe for marble before using it.", surface: "marble floor", short: "Marble floor: no acid cleaners" },
  { when: (h) => /stone/i.test(h.bathroom?.floor || "") || /stone/i.test(h.home?.floor || ""), cat: ["bathroom", "home"], text: "The floor is natural stone. Please check the product is safe for stone first.", surface: "stone floor", short: "Stone floor: check product first" },
  { when: (h) => /Wood/i.test(h.home?.floor || ""), cat: ["home"], text: "Some floors are wood or laminate. Please use very little water on them.", surface: "wooden floor", short: "Wooden floor: very little water" },
  { when: (h) => /chrome|coated/i.test(h.bathroom?.taps || ""), cat: ["bathroom"], text: "The taps have a shiny or coated finish that scratches easily. Please avoid hard scrubbers or sandpaper on them.", surface: "tap finish", short: "Shiny taps: no hard scrubbers" },
  { when: (h) => /Matt|rough/i.test(h.bathroom?.walls || ""), cat: ["bathroom"], text: "The wall tiles are matt or rough, so dirt sits in the surface. They may need more time than shiny tiles.", surface: "matt tiles", short: "Matt tiles: may need more time" },
  { when: (h) => h.bathroom?.hard_water === "Yes", cat: ["bathroom"], text: "There are hard-water marks. Please tell me before starting if removing them is part of the package and safe for my taps and tiles.", surface: "hard-water marks", short: "Hard-water marks: ask if included", ask: true },
  { when: (h) => h.bathroom?.glass === "Yes", cat: ["bathroom"], text: "There is a glass partition. Please use a soft cloth on the glass.", surface: "shower glass", short: "Glass: soft cloth" },
  { when: (h) => /Marble/i.test(h.kitchen?.counter || ""), cat: ["kitchen"], text: "The countertop is marble. Lemon, vinegar or acid cleaners can mark it. Please check the product first.", surface: "marble counter", short: "Marble counter: no lemon or acid" },
  { when: (h) => /Glossy/i.test(h.kitchen?.cabinets || ""), cat: ["kitchen"], text: "The cabinet doors are glossy and scratch easily. Please use a soft cloth.", surface: "glossy cabinets", short: "Glossy cabinets: soft cloth" },
  { when: (h) => /Wood/i.test(h.kitchen?.cabinets || ""), cat: ["kitchen"], text: "The cabinet doors are wood. Please keep them only lightly damp.", surface: "wooden cabinets", short: "Wooden cabinets: lightly damp only" },
  { when: (h) => h.kitchen?.oil === "Daily", cat: ["kitchen"], text: "We cook with oil daily, so grease builds up on tiles and the chimney outside. These may need extra time.", surface: "grease", short: "Daily oil: grease needs time" },
  { when: (h) => /^Leather/i.test(h.sofa?.material || ""), cat: ["sofa"], text: "The sofa is real leather. Please use only products made for leather and avoid soaking it.", surface: "leather sofa", short: "Leather: leather products only" },
  { when: (h) => /Faux|rexine/i.test(h.sofa?.material || ""), cat: ["sofa"], text: "The sofa is faux leather. Please avoid strong solvents; they can peel it.", surface: "faux leather", short: "Faux leather: no strong solvents" },
  { when: (h) => /Velvet|Suede/i.test(h.sofa?.material || ""), cat: ["sofa"], text: "The sofa is velvet or suede. Please test any product on a hidden spot first.", surface: "delicate fabric", short: "Velvet or suede: test hidden spot" },
  { when: (h) => h.sofa?.colour === "Light", cat: ["sofa"], text: "The sofa is light coloured. Please test the product on a hidden spot first so it does not leave patches.", surface: "light fabric", short: "Light fabric: test hidden spot" },
  { when: (h) => /Kids|Pets|Both/.test(h.sofa?.kids_pets || ""), cat: ["sofa"], text: "Kids or pets use this sofa. Please tell me how long it needs to dry before use.", surface: "drying", short: "Kids or pets: ask drying time" },
  { when: (h) => /Wool|Silk/i.test(h.carpet?.material || ""), cat: ["carpet"], text: "The carpet is wool, silk or hand-made. Please test any product on a hidden spot and ask before wet cleaning.", surface: "delicate carpet", short: "Delicate carpet: test hidden spot" },
  { when: (h) => h.carpet?.colour === "Light", cat: ["carpet"], text: "The carpet is light coloured. Please test the product on a hidden spot first.", surface: "light carpet", short: "Light carpet: test hidden spot" },
  { when: (h) => /Foam|Coir/i.test(h.mattress?.type || ""), cat: ["mattress"], text: "This mattress soaks up water. Please keep it only lightly damp and tell me the drying time.", surface: "mattress", short: "Foam or coir: lightly damp only" },
  { when: (h) => h.mattress?.stains === "Yes", cat: ["mattress"], text: "There are old stains. Please tell me before starting if they can be removed in this package.", surface: "old stains", short: "Old stains: ask what is possible", ask: true },
  { when: (h) => h.home?.pets === "Yes", cat: ["home"], text: "There are pets at home. Please tell me if any product used is unsafe for pets until dry.", surface: "pets", short: "Pets: ask if products are safe" },
  { when: (h) => h.home?.smell === "Yes", cat: ["home"], text: "Someone at home is sensitive to strong smells and dust. Mild products are preferred, please.", surface: "smell", short: "Sensitive to smells: mild products" },
  { when: (h) => h.home?.fragile === "Yes", cat: ["home"], text: "Some items in the rooms are fragile. Please ask me before moving them.", surface: "fragile items", short: "Fragile items: ask before moving" },
];

// ---------------- reading the customer's notes ----------------
const LEX = {
  good: ["spotless", "sparkling", "shining", "shiny", "very clean", "neatly", "well done", "done well", "cleaned well", "good job", "great", "perfect", "excellent", "nice", "happy", "satisfied", "fresh", "like new", "brand new", "good", "properly", "achha", "badhiya", "saaf ho gaya", "clean now", "came off", "removed"],
  missed: ["not cleaned", "not clean", "wasn't cleaned", "was not cleaned", "were not cleaned", "didn't clean", "did not clean", "didnt clean", "missed", "skipped", "forgot", "ignored", "left out", "untouched", "not touched", "not done", "didn't do", "did not do", "never cleaned", "not even", "nahi kiya", "chhod diya", "still dirty", "dirty", "no one cleaned"],
  partly: ["partly", "partially", "half", "some parts", "only some", "only one", "few spots", "patchy", "uneven", "not fully", "not completely", "not properly", "just wiped", "only wiped", "surface level", "quick wipe", "average", "okay but", "ok but"],
  remain: ["still", "still there", "still has", "still have", "remain", "remained", "remaining", "not removed", "didn't go", "did not go", "didn't come off", "did not come off", "couldn't remove", "could not remove", "can't be removed", "cannot be removed", "won't come off", "not gone", "persist", "left behind", "still visible", "nahi gaya", "nahi nikla"],
  damage: ["damage", "damaged", "scratch", "scratched", "scratches", "broke", "broken", "crack", "cracked", "chipped", "discolour", "discolor", "discoloured", "discolored", "faded", "bleached", "peeled", "peeling", "burnt", "burned", "etched", "dull patch", "dull patches", "lost shine", "leak", "leaking", "ruined", "spoiled", "toot", "kharab", "tod diya", "sandpaper", "acid"],
  scope: ["not included", "not part of", "not in the package", "not in package", "outside the package", "extra charge", "extra charges", "charged extra", "asked extra", "pay extra", "additional cost", "add-on", "addon", "separate package", "not covered"],
  rush: ["rushed", "in a hurry", "hurry", "quickly left", "left early", "finished early", "too fast", "short time", "within an hour", "jaldi"],
  late: ["late", "delayed", "came late", "no show", "no-show", "didn't come", "did not come", "cancelled", "canceled", "rescheduled"],
  product: ["chemical", "chemicals", "product", "products", "liquid", "harpic", "acid", "bleach", "phenyl", "machine", "equipment", "vacuum", "brush", "scrubber"],
  smell: ["strong smell", "smell of chemical", "chemical smell", "headache", "fumes", "pungent"],
  pref: ["i prefer", "prefer", "please don't", "please do not", "don't use", "do not use", "avoid", "next time", "i want", "i'd like", "i would like", "should bring", "bring", "use my own", "my own products"],
};
const NEG_FLIP = ["not ", "n't ", "no ", "never ", "nahi "];

function has(text, list) { return list.filter((w) => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`, "i").test(text)); }

export function splitClauses(text) {
  return String(text || "")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?;])\s+|\s+(?:but|however|although|though|whereas|while|lekin|par)\s+|,\s*(?=(?:and\s+)?(?:the|my|his|her|their|its|it|he|she|they)\s)/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);
}

export function findAreas(clause, category) {
  const cat = CATEGORIES[category];
  if (!cat) return [];
  const c = " " + clause.toLowerCase() + " ";
  const hits = [];
  for (const a of cat.areas) {
    const keys = [...a.keys].sort((x, y) => y.length - x.length);
    for (const k of keys) {
      const re = new RegExp(`[^a-z]${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^a-z]`, "i");
      if (re.test(c)) { hits.push({ id: a.id, key: k, len: k.length }); break; }
    }
  }
  // prefer the more specific area when one key sits inside another (e.g. "wall tile" vs "tile", "shower glass" vs "glass")
  return hits.filter((h) => !hits.some((o) => o !== h && o.len > h.len && o.key.includes(h.key))).map((h) => h.id);
}

// Rule reader: one clause -> outcome guess with reasons.
export function readClause(clause) {
  const c = clause.toLowerCase();
  const found = {};
  for (const k of Object.keys(LEX)) found[k] = has(c, LEX[k]);
  // "not good", "not clean" etc. turn a good word into a problem
  const negatedGood = found.good.filter((w) => NEG_FLIP.some((n) => c.includes(n + w) || c.includes(n + "very " + w) || c.includes(n + "so " + w)));
  const good = found.good.filter((w) => !negatedGood.includes(w));
  let outcome = null, why = [];
  if (found.damage.length) { outcome = "damage"; why = found.damage; }
  else if (found.scope.length) { outcome = "not_in_package"; why = found.scope; }
  else if (found.remain.length) { outcome = "remains"; why = found.remain; }
  else if (found.missed.length || negatedGood.length) { outcome = "missed"; why = [...found.missed, ...negatedGood.map((w) => "not " + w)]; }
  else if (found.partly.length) { outcome = "partly"; why = found.partly; }
  else if (good.length) { outcome = "good"; why = good; }
  return { outcome, why, rush: found.rush.length > 0, late: found.late.length > 0, product: found.product, smell: found.smell.length > 0, pref: found.pref.length > 0 };
}

export const OUTCOME_LABEL = {
  good: "Covered",
  partly: "Partly done",
  missed: "Not covered",
  remains: "Tried, but marks remain",
  not_in_package: "Not in the package",
  damage: "Damage reported",
  unsure: "Not clear yet",
};
// Kinds from the spec: reported omission, scope mismatch, outcome limitation, unverified concern
export const KIND = {
  missed: "Reported omission",
  partly: "Outcome limitation",
  remains: "Outcome limitation",
  not_in_package: "Scope mismatch",
  damage: "Damage concern",
  unsure: "Unverified concern",
  good: "Worked",
};

const statusToOutcome = { good: "good", partly: "partly", missed: "missed", not_in_package: "not_in_package", unsure: "unsure" };

// Turn a visit (ticks + damage answer + notes) into a structured record. `model` is an optional
// function(clause) -> {outcome, score} from the in-browser AI; rules still run and are shown side by side.
export function analyseVisit(visit, opts = {}) {
  const { model = null } = opts;
  const cat = CATEGORIES[visit.category];
  const items = {};
  const add = (area, outcome, source, quote, why) => {
    if (!items[area]) items[area] = { area, label: cat.areas.find((a) => a.id === area)?.label || visit.labels?.[area] || area, ticks: null, notes: [] };
    if (source === "tick") items[area].ticks = outcome;
    else items[area].notes.push({ outcome, quote, why, source });
  };
  for (const [area, st] of Object.entries(visit.ticks || {})) if (st) add(area, statusToOutcome[st], "tick");

  const flags = { rush: false, late: false, smell: false, products: new Set(), prefs: [], unplaced: [] };
  let prevAreas = [];
  for (const clause of splitClauses(visit.notes)) {
    const r = readClause(clause);
    let outcome = r.outcome, source = "rules", why = r.why;
    if (model && model[clause]) {
      const m = model[clause];
      if (!outcome && m.score >= 0.6) { outcome = m.outcome; source = "ai"; why = [`AI ${Math.round(m.score * 100)}% sure`]; }
      else if (outcome && m.outcome !== outcome && m.score >= 0.85 && outcome !== "damage") { outcome = m.outcome; source = "ai"; why = [...why, `AI ${Math.round(m.score * 100)}% sure`]; }
    }
    if (r.rush) flags.rush = true;
    if (r.late) flags.late = true;
    if (r.smell) flags.smell = true;
    r.product.forEach((p) => flags.products.add(p));
    if (r.pref) flags.prefs.push(clause);
    let areas = findAreas(clause, visit.category);
    // "..., they said it is not included" -> refers back to the previous clause's area
    if (!areas.length && prevAreas.length && /^(and |so |as )?(it|they|he|she|this|that|which|these|those)\b/i.test(clause)) areas = prevAreas;
    if (areas.length) prevAreas = areas;
    if (!areas.length && outcome === "damage" && visit.damage?.area) areas = [visit.damage.area];
    if (areas.length && outcome) areas.forEach((a) => add(a, outcome, source, clause, why));
    else if (outcome && outcome !== "good") flags.unplaced.push({ clause, outcome });
  }
  if (visit.damage && visit.damage.level && visit.damage.level !== "none") {
    const a = visit.damage.area || "_other";
    if (a !== "_other") {
      const already = items[a]?.notes.some((n) => n.outcome === "damage");
      if (!already) add(a, "damage", "tick", null, [visit.damage.level]);
      items[a].damage = visit.damage.level;
    }
  }

  // decide each area and find conflicts that need one quick question
  const questions = [];
  const scopeQs = [];
  const findings = [];
  for (const it of Object.values(items)) {
    const noteOut = pickNoteOutcome(it.notes);
    let final = it.ticks || noteOut || "unsure";
    if (it.damage || it.notes.some((n) => n.outcome === "damage")) final = "damage";
    else if (it.ticks === "good" && noteOut && noteOut !== "good") {
      questions.push({ area: it.area, text: `You ticked "${it.label}" as covered, but your note says "${it.notes.find((n) => n.outcome === noteOut).quote.replace(/[.!]+$/, "")}". Which is right?`, options: ["Covered", OUTCOME_LABEL[noteOut]], map: ["good", noteOut] });
      final = noteOut;
    } else if (it.ticks && it.ticks !== "good" && noteOut === "good" && !it.notes.some((n) => n.outcome !== "good")) {
      questions.push({ area: it.area, text: `You ticked "${it.label}" as ${OUTCOME_LABEL[it.ticks].toLowerCase()}, but your note sounds happy with it. Which is right?`, options: [OUTCOME_LABEL[it.ticks], "Covered"], map: [it.ticks, "good"] });
    } else if (!it.ticks && noteOut === "remains") final = "remains";
    if ((final === "missed" || final === "remains" || final === "partly") && !it.ticks) {
      scopeQs.push({ area: it.area, text: `Was "${it.label}" part of the package you booked?`, options: ["Yes, it was included", "No, it was extra", "Not sure"], map: [final, "not_in_package", "unsure_scope"] });
    }
    findings.push({ area: it.area, label: it.label, outcome: final, kind: KIND[final], source: it.ticks && it.notes.length ? "tick + note" : it.ticks ? "tick" : it.notes.some((n) => n.source === "ai") ? "AI from note" : "note", quotes: [...it.notes].sort((a, b) => (b.outcome === final) - (a.outcome === final)).map((n) => n.quote).filter(Boolean), why: it.notes.flatMap((n) => n.why || []) });
  }
  if (visit.damage && visit.damage.level && visit.damage.level !== "none" && (!visit.damage.area || visit.damage.area === "_other")) {
    findings.push({ area: "_other", label: visit.damage.what || "Other surface", outcome: "damage", kind: KIND.damage, source: "tick", quotes: [], why: [visit.damage.level] });
  }
  for (const u of flags.unplaced.slice(0, 2)) {
    questions.push({ area: null, text: `Your note says "${u.clause.replace(/[.!]+$/, "")}". Which task was this about?`, options: cat.areas.map((a) => a.label).slice(0, 6), map: cat.areas.map((a) => a.id).slice(0, 6), outcome: u.outcome });
  }
  questions.push(...scopeQs.slice(0, 2));
  const order = { damage: 0, missed: 1, remains: 2, partly: 3, not_in_package: 4, unsure: 5, good: 6 };
  findings.sort((a, b) => order[a.outcome] - order[b.outcome]);
  return { findings, questions: questions.slice(0, 3), flags: { ...flags, products: [...flags.products] }, summary: summarise(findings, flags, visit) };
}

function pickNoteOutcome(notes) {
  if (!notes.length) return null;
  const rank = ["damage", "not_in_package", "remains", "missed", "partly", "good", "unsure"];
  return [...notes].sort((a, b) => rank.indexOf(a.outcome) - rank.indexOf(b.outcome))[0].outcome;
}

export function summarise(findings, flags = {}, visit = {}) {
  const rated = findings.filter((f) => f.outcome !== "unsure");
  const bad = rated.filter((f) => ["missed", "remains", "partly", "damage"].includes(f.outcome));
  const good = rated.filter((f) => f.outcome === "good");
  const scope = rated.filter((f) => f.outcome === "not_in_package");
  const out = [];
  const names = (arr) => listJoin(arr.map((f) => f.label.toLowerCase()));
  if (!rated.length) out.push("Not enough detail yet. Tick a few areas or add a short note.");
  else if (!bad.length && !scope.length) out.push(`Everything you rated went well (${names(good)}). CleanProof will keep this as your standard for next time.`);
  else if (bad.length <= good.length) out.push(`Most of the work was fine. The main problem was ${names(bad)}, not the whole service.`);
  else out.push(`Many areas had problems this time: ${names(bad)}.`);
  if (good.length && bad.length) out.push(`Keep as before: ${names(good)}.`);
  if (scope.length) out.push(`${cap(names(scope))} ${scope.length > 1 ? "were" : "was"} not in your package. Pick a package that includes ${scope.length > 1 ? "them" : "it"} next time, or ask before the visit.`);
  if (findings.some((f) => f.outcome === "damage")) out.push("You reported damage. If you have not told Urban Company yet, use Help on that booking in the app. CleanProof only keeps a note so it does not happen again.");
  if (flags.rush) out.push("You felt the job was rushed. Next time, ask how long it will take before work starts.");
  return out;
}

function listJoin(a) { return a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }

// ---------------- learning across visits ----------------
export function learn(visits, category, home = {}) {
  const vs = visits.filter((v) => v.category === category && v.record).sort((a, b) => a.date.localeCompare(b.date));
  const byArea = {};
  vs.forEach((v, i) => {
    for (const f of v.record.findings) {
      (byArea[f.area] ||= { area: f.area, label: f.label, history: [] }).history.push({ i, date: v.date, outcome: f.outcome, quotes: f.quotes });
    }
  });
  const keep = [], focus = [], scope = [], improving = [], damage = [];
  for (const a of Object.values(byArea)) {
    const h = a.history, last = h[h.length - 1];
    const issues = h.filter((x) => ["missed", "remains", "partly"].includes(x.outcome));
    const goods = h.filter((x) => x.outcome === "good");
    const dmg = h.filter((x) => x.outcome === "damage");
    const entry = { ...a, issues: issues.length, goods: goods.length, total: h.length, lastOutcome: last.outcome, lastQuote: [...h].reverse().find((x) => x.quotes?.length)?.quotes[0] };
    if (dmg.length) damage.push(entry);
    if (last.outcome === "not_in_package") scope.push(entry);
    else if (last.outcome === "good" && issues.length) improving.push(entry);
    else if (last.outcome === "good") keep.push(entry);
    else if (issues.length) focus.push(entry);
  }
  focus.sort((a, b) => b.issues - a.issues);
  const care = CARE.filter((c) => c.cat.includes(category) && c.when(home)).map((c) => ({ text: c.text, short: c.short, surface: c.surface, from: "home", ask: !!c.ask }));
  for (const d of damage) {
    const q = [...d.history].reverse().find((x) => x.outcome === "damage")?.quotes?.[0];
    care.unshift({ text: `Last time there was damage to the ${d.label.toLowerCase()}${q ? ` ("${q.replace(/[.!]+$/, "")}")` : ""}. Please take extra care here and check the product is safe for this surface.`, short: `${d.label}: damaged before, extra care`, surface: d.label, from: "past visit" });
  }
  const rushCount = vs.filter((v) => v.record.flags?.rush).length;
  const lateCount = vs.filter((v) => v.record.flags?.late).length;
  const prefs = [...new Set(vs.flatMap((v) => v.record.flags?.prefs || []))];
  const seenE = new Set();
  const expect = [...vs].reverse().flatMap((v) => (v.record.better || []).map((e) => ({ ...e, date: v.date }))).filter((e) => !seenE.has(e.id) && seenE.add(e.id));
  return { expect, visits: vs.length, keep, focus, scope, improving, damage, care, rushCount, lateCount, prefs, lastDate: vs.length ? vs[vs.length - 1].date : null };
}

// ---------------- next-visit brief ----------------
export function needRoute(need) {
  if (need === "fix_old") return { route: "recovery", title: "This sounds like last visit's unfinished work", text: "An unfinished job from your last booking is not a new booking. Use Help on that booking in the Urban Company app. Your record below lists exactly what was left, so you can explain it quickly." };
  if (need === "none") return { route: "none", title: "No booking needed right now", text: "That's fine. Your record stays saved on this device. Come back when you need a clean, and your brief will be ready." };
  if (need === "new") return { route: "brief" };
  return { route: "ask" };
}

export function buildBrief(learned, category, extra = {}) {
  const cat = CATEGORIES[category];
  const items = [];
  const push = (section, text, why) => items.push({ id: section + items.length, section, text, why, on: true });
  if (extra.occasion) push("about", `This visit: ${extra.occasion}.`, "You told us");
  for (const c of learned.care) push("care", c.text, c.from === "home" ? "From your home details" : "From your past visit");
  for (const f of learned.focus) push("focus", `${f.label}: ${{ remains: "marks were still there", partly: "it was only partly done", damage: "it was damaged", missed: "it was missed" }[f.lastOutcome] || "it had a problem"} last time${f.issues > 1 ? ` (${f.issues} of ${f.total} visits)` : ""}. Please give it extra attention.`, f.lastQuote ? `Your note: "${f.lastQuote.replace(/[.!]+$/, "")}"` : "From your ticks");
  for (const f of learned.improving) push("focus", `${f.label}: good last time after earlier problems. Please do it the same way.`, `${f.goods} good, ${f.issues} not`);
  for (const f of learned.keep) push("keep", `${f.label}: done well before. Same standard, please.`, `${f.goods} of ${f.total} visits good`);
  for (const f of learned.scope) push("ask", `Is ${f.label.toLowerCase()} included in this package? Last time it was not.`, "From your past visit");
  if (learned.care.some((c) => c.ask)) push("ask", "Is removing hard-water marks included, and is the product safe for my taps and tiles?", "From your home details");
  push("ask", "Which areas are included in this package, and is anything extra charged?", "Clear scope helps both sides");
  if (learned.rushCount) push("ask", "How long will the work take?", `You felt rushed in ${learned.rushCount} visit${learned.rushCount > 1 ? "s" : ""}`);
  if (extra.skip) push("skip", `Please skip: ${extra.skip}.`, "You told us");
  for (const e of learned.expect || []) push("expect", e.ask, `You said last time: ${e.from}`);
  for (const p of learned.prefs.slice(0, 3)) push("pref", p.replace(/^./, (m) => m.toUpperCase()), "From your notes");
  const check = [...learned.focus, ...learned.improving].map((f) => f.label.toLowerCase());
  if (check.length) push("check", `Before you leave, can we look at the ${listJoin(check)} together?`, "So nothing is missed");
  return { category, label: cat.label, items, created: extra.today || new Date().toISOString().slice(0, 10) };
}

export const SECTIONS = [
  ["about", "About this visit"],
  ["care", "Please take care"],
  ["focus", "Please focus on"],
  ["expect", "Set from your feedback"],
  ["keep", "Same as last time"],
  ["pref", "My preferences"],
  ["skip", "Not needed"],
  ["ask", "Questions before you start"],
  ["check", "At the end"],
];

export function briefText(brief, name = "") {
  const lines = [`Hello! A few notes about my home${name ? ` (${name})` : ""} for today's ${brief.label.toLowerCase()} cleaning.`, ""];
  for (const [id, title] of SECTIONS) {
    const its = brief.items.filter((i) => i.section === id && i.on);
    if (!its.length) continue;
    lines.push(title.toUpperCase());
    its.forEach((i) => lines.push("- " + i.text));
    lines.push("");
  }
  lines.push("These are my own notes to help. Only the work in the booked service is expected. Thank you!");
  return lines.join("\n");
}

// For the optional AI model: the candidate labels and how they map back.
export const ZS_LABELS = {
  "was cleaned well": "good",
  "was missed or not cleaned": "missed",
  "was only partly cleaned": "partly",
  "still has marks or stains": "remains",
  "was damaged": "damage",
  "was not included in the package": "not_in_package",
};

// ---------------- items the checklist did not list ("they forgot the ceiling") ----------------
const MISS_PATTERNS = [
  /(?:forgot|forget|forgotten)\s+(?:to\s+(?:clean|do|wipe|dust)\s+)?(?:the\s+|my\s+)?([a-z][a-z\s-]{2,30}?)(?=[.,;!]|\s+(?:and|but|too|also|completely|fully|at all)\b|$)/i,
  /(?:didn'?t|did not|never)\s+(?:clean|do|touch|wipe|dust)\s+(?:the\s+|my\s+)?([a-z][a-z\s-]{2,30}?)(?=[.,;!]|\s+(?:and|but|too|also|at all)\b|$)/i,
  /(?:the\s+|my\s+)?([a-z][a-z\s-]{2,30}?)\s+(?:was|were|is|are)\s+(?:not|never)\s+(?:cleaned|done|touched|wiped|dusted)/i,
  /(?:skipped|missed|left)\s+(?:the\s+|my\s+)?([a-z][a-z\s-]{2,30}?)(?=[.,;!]|\s+(?:and|but|too|also|completely)\b|$)/i,
];
const STOP = new Set(["it", "this", "that", "them", "everything", "anything", "work", "job", "things", "some", "a lot", "many", "early", "on time", "time", "half"]);
export function extraMissedItems(text, category) {
  const out = [];
  for (const clause of splitClauses(text)) {
    for (const re0 of MISS_PATTERNS) for (const m of clause.matchAll(new RegExp(re0.source, "gi"))) {
      // "the ceiling and the window" -> both
      const phrases = [m[1]];
      let rest = clause.slice(m.index + m[0].length);
      for (let k = 0; k < 3; k++) {
        const n = rest.match(/^\s*(?:,\s*)?(?:and\s+|,\s*)(?:also\s+)?(?:the\s+|my\s+)?([a-z][a-z\s-]{2,30}?)(?=[.,;!]|\s+(?:and|but|too|also)\b|$)/i);
        if (!n || /^(skipped|missed|left|forgot|forget|didn|did|never|was|were|is|are|he|she|they|it|i|we|then|also|rest)\b/i.test(n[1])) break;
        phrases.push(n[1]); rest = rest.slice(n[0].length);
      }
      for (const raw of phrases) {
        const phrase = raw.trim().toLowerCase().replace(/\s+(properly|again|well|today|this time|completely|at all)$/, "");
        if (STOP.has(phrase) || phrase.split(" ").length > 4) continue;
        const known = findAreas(phrase, category);
        const id = known[0] || "c_" + phrase.replace(/[^a-z]+/g, "_");
        const label = known[0] ? CATEGORIES[category].areas.find((a) => a.id === known[0]).label : phrase[0].toUpperCase() + phrase.slice(1);
        if (!out.some((o) => o.id === id)) out.push({ id, label, quote: clause, custom: !known[0] });
      }
    }
  }
  return out;
}

// ---------------- suggested next date ----------------
export function suggestNext(findings) {
  const rated = findings.filter((f) => ["good", "partly", "missed", "remains", "damage"].includes(f.outcome));
  const missed = rated.filter((f) => ["missed", "remains", "damage"].includes(f.outcome)).length;
  const partly = rated.filter((f) => f.outcome === "partly").length;
  const share = rated.length ? (missed + partly * 0.5) / rated.length : 0;
  if (missed >= 3 || share >= 0.3) return { days: 30, reason: `${missed + partly} of ${rated.length} tasks were not fully covered, so an earlier visit is suggested.` };
  if (missed + partly > 0) return { days: 45, reason: `${missed + partly} task${missed + partly > 1 ? "s were" : " was"} not fully covered.` };
  return { days: 60, reason: "Everything was covered, so the usual gap is fine." };
}

// ---------------- personalised bundle ----------------
export function makeBundle(learned, category) {
  const cat = CATEGORIES[category];
  const standard = cat.areas.filter((a) => !a.extra).map((a) => a.label);
  const focus = [...learned.focus.map((f) => ({ label: f.label, why: { remains: "marks stayed last time", partly: "only partly done last time", damage: "damaged last time", missed: "not covered last time" }[f.lastOutcome] || "had a problem last time" })), ...learned.improving.map((f) => ({ label: f.label, why: "better last time, keep it up" }))];
  const addons = learned.scope.map((f) => ({ label: f.label, why: "not in your last package" }));
  const keep = learned.keep.map((f) => f.label);
  return { category, label: cat.label, standard, focus, addons, keep, care: learned.care.map((c) => c.short || c.text), expect: (learned.expect || []).map((e) => e.ask), costsMore: addons.length > 0 };
}

// ---------------- need check (spec: classify_need before any paid suggestion) ----------------
export const NEED = {
  new: { label: "New cleaning need", route: "bundle" },
  mixed: { label: "New need, plus an old issue", route: "bundle" },
  same_unresolved: { label: "Only last visit's leftover", route: "help" },
  routine: { label: "House help can manage", route: "none" },
  none: { label: "No need right now", route: "none" },
  unclear: { label: "Not clear yet", route: "ask" },
};
const NEED_WORDS = {
  none: ["not now", "no need", "don't need", "do not need", "just checking", "just looking", "maybe later", "later", "next month", "abhi nahi", "nothing right now"],
  routine: ["maid", "bai", "house help", "househelp", "my help", "didi", "cook", "helper at home"],
  routineVerb: ["can do", "can manage", "will do", "will manage", "manages", "is enough", "enough", "handles", "takes care"],
  old: ["still", "redone", "redo it", "never done", "never cleaned", "leftover", "left over", "come back", "redo", "re-do", "not fixed", "same problem", "same issue", "last time", "last visit", "previous visit", "from before", "pending", "was not done", "wasn't done", "unfinished", "complaint", "refund", "warranty"],
  fresh: ["guest", "guests", "party", "festival", "diwali", "holi", "eid", "christmas", "puja", "pooja", "wedding", "moving", "shifting", "move in", "move out", "monthly", "regular", "routine clean", "due", "dirty again", "time for", "it's been", "its been", "deep clean", "renovation", "painting", "baby", "new baby", "visitors", "relatives", "family coming", "season", "monsoon", "summer"],
};
const hasAny = (t, list) => list.filter((w) => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`, "i").test(t));

export function classifyNeed(text, learned = null) {
  const t = String(text || "").toLowerCase().replace(/-/g, " ").trim();
  if (!t) return { need: "unclear", why: ["no answer yet"] };
  const none = hasAny(t, NEED_WORDS.none);
  const routine = hasAny(t, NEED_WORDS.routine).length && hasAny(t, NEED_WORDS.routineVerb).length;
  const old = hasAny(t, NEED_WORDS.old);
  const fresh = hasAny(t, NEED_WORDS.fresh);
  // an old issue is stronger when it names a task that was not covered last time
  const focusHit = learned ? [...learned.focus, ...learned.damage].filter((f) => t.includes(f.label.toLowerCase().replace(/-/g, " ").split(" ").slice(0, 2).join(" "))).map((f) => f.label) : [];
  if (routine) return { need: "routine", why: hasAny(t, NEED_WORDS.routine) };
  if (fresh.length && (old.length || focusHit.length)) return { need: "mixed", why: [...fresh, ...old, ...focusHit] };
  if (fresh.length) return { need: "new", why: fresh };
  if (old.length || focusHit.length) return { need: "same_unresolved", why: [...old, ...focusHit] };
  if (none.length) return { need: "none", why: none };
  return { need: "unclear", why: ["no clear signal"] };
}

// ---------------- expected vs actual ----------------
export function compareExpectations(priorities = [], findings = [], labels = {}) {
  return priorities.map((id) => {
    const f = findings.find((x) => x.area === id);
    return { id, label: f?.label || labels[id] || id, outcome: f ? f.outcome : "unsure", met: f?.outcome === "good" };
  });
}

// ---------------- My Home: rooms and materials ----------------
// Each question can feed the care rules through `to` (path in the service-shaped home object).
const FLOOR_OPTS = ["Marble", "Granite", "Vitrified tiles", "Wooden or laminate", "Kota stone", "Mosaic"];
const TILE_OPTS = ["Ceramic", "Vitrified", "Anti-skid", "Glass mosaic", "Natural stone", "No tiles", "Other"];
const floorQ = (to, cats, extra = []) => ({ id: "floor", q: "Flooring type", opts: [...extra, ...FLOOR_OPTS, "Other"], to, cats });
const tileQ = (cats) => ({ id: "tiles", q: "Tile type", opts: TILE_OPTS, cats });
export const ROOMS = [
  { id: "bathroom", label: "Bathroom", icon: "🛁", qs: [
    floorQ("bathroom.floor", ["bathroom", "home"]),
    tileQ(["bathroom", "home"]),
    { id: "walls", q: "Walls", opts: ["Shiny tiles", "Matt or rough tiles", "Paint", "Stone", "Not sure"], to: "bathroom.walls", cats: ["bathroom", "home"] },
    { id: "taps", q: "Tap finish", opts: ["Shiny chrome", "Black, gold or coated", "Steel", "Not sure"], to: "bathroom.taps", cats: ["bathroom", "home"] },
    { id: "hard_water", q: "White hard-water marks?", opts: ["Yes", "No", "Not sure"], to: "bathroom.hard_water", cats: ["bathroom", "home"] },
    { id: "glass", q: "Glass shower partition?", opts: ["Yes", "No"], to: "bathroom.glass", cats: ["bathroom", "home"] },
  ] },
  { id: "kitchen", label: "Kitchen", icon: "🍳", qs: [
    floorQ("home.kitchenfloor", ["kitchen", "home"]),
    tileQ(["kitchen", "home"]),
    { id: "counter", q: "Countertop", opts: ["Granite", "Marble", "Quartz", "Steel", "Tile or laminate", "Not sure"], to: "kitchen.counter", cats: ["kitchen", "home"] },
    { id: "cabinets", q: "Cabinet doors", opts: ["Laminate", "Glossy acrylic", "Wood or veneer", "Painted", "Not sure"], to: "kitchen.cabinets", cats: ["kitchen", "home"] },
    { id: "sink", q: "Sink", opts: ["Steel", "Granite or quartz", "Ceramic"], cats: ["kitchen"] },
    { id: "chimney", q: "Chimney?", opts: ["Yes", "No"], to: "kitchen.chimney", cats: ["kitchen", "home"] },
    { id: "oil", q: "Oily cooking", opts: ["Daily", "Sometimes", "Rarely"], to: "kitchen.oil", cats: ["kitchen", "home"] },
  ] },
  { id: "living", label: "Living room", icon: "🛋️", qs: [
    floorQ("home.floor", ["home"]),
    tileQ(["home"]),
    { id: "sofa_material", q: "Sofa material", opts: ["Fabric", "Velvet", "Leather", "Faux leather or rexine", "Suede", "No sofa"], to: "sofa.material", cats: ["sofa", "home"] },
    { id: "sofa_colour", q: "Sofa colour", opts: ["Light", "Dark", "Mixed or patterned"], to: "sofa.colour", cats: ["sofa"] },
    { id: "rug", q: "Rug or carpet", opts: ["Wool", "Synthetic", "Silk or hand-made", "No rug"], to: "carpet.material", cats: ["carpet", "home"] },
    { id: "rug_colour", q: "Rug colour", opts: ["Light", "Dark", "Mixed or patterned"], to: "carpet.colour", cats: ["carpet"] },
    { id: "furniture", q: "Furniture finish", opts: ["Polished wood", "Laminate", "Glass tops", "Metal", "Mixed"], to: "home.furniture", cats: ["home"] },
  ] },
  { id: "bedroom", label: "Bedroom", icon: "🛏️", qs: [
    floorQ("home.bedfloor", ["home"], ["Carpet"]),
    tileQ(["home"]),
    { id: "mattress", q: "Mattress type", opts: ["Foam", "Spring", "Coir", "Not sure"], to: "mattress.type", cats: ["mattress"] },
    { id: "mattress_stains", q: "Old stains on the mattress?", opts: ["Yes", "No"], to: "mattress.stains", cats: ["mattress"] },
    { id: "wardrobe", q: "Wardrobe doors", opts: ["Laminate", "Wood", "Glossy", "Mirror"], to: "home.wardrobe", cats: ["home"] },
  ] },
  { id: "gym", label: "Gym", icon: "🏋️", qs: [
    floorQ("home.gymfloor", ["home"], ["Rubber mats"]),
    tileQ(["home"]),
    { id: "equipment", q: "Equipment", opts: ["Metal machines", "Padded benches", "Both", "None"], to: "home.gymgear", cats: ["home"] },
    { id: "mirror", q: "Mirror wall?", opts: ["Yes", "No"], cats: ["home"] },
  ] },
  { id: "balcony", label: "Balcony", icon: "🪴", qs: [
    floorQ("home.balconyfloor", ["home"], ["Wooden deck", "Cement"]),
    tileQ(["home"]),
    { id: "plants", q: "Plants?", opts: ["Yes", "No"], to: "home.plants", cats: ["home"] },
    { id: "railing", q: "Railing", opts: ["Iron", "Aluminium", "Glass"], to: "home.railing", cats: ["home"] },
  ] },
  { id: "household", label: "Household", icon: "👪", qs: [
    { id: "kids", q: "Kids at home?", opts: ["Yes", "No"], to: "home.kids", cats: ["sofa", "mattress", "carpet", "home"] },
    { id: "pets", q: "Pets at home?", opts: ["Yes", "No"], to: "home.pets", cats: ["sofa", "carpet", "home"] },
    { id: "smell", q: "Sensitive to strong smells or dust?", opts: ["Yes", "No"], to: "home.smell", cats: ["bathroom", "kitchen", "sofa", "carpet", "mattress", "home"] },
    { id: "fragile", q: "Fragile or costly items?", opts: ["Yes", "No"], to: "home.fragile", cats: ["home"] },
  ] },
];

// rooms answers -> the service-shaped object the care rules read
export function roomsToHome(rooms = {}) {
  const h = { bathroom: {}, kitchen: {}, sofa: {}, carpet: {}, mattress: {}, home: {} };
  for (const r of ROOMS) for (const q of r.qs) {
    const v = rooms[r.id]?.[q.id];
    if (!v || !q.to) continue;
    const [a, b] = q.to.split(".");
    h[a][b] = v;
  }
  if (!h.home.floor && h.home.bedfloor) h.home.floor = h.home.bedfloor;
  const k = h.home.kids === "Yes", p = h.home.pets === "Yes";
  if (h.home.kids || h.home.pets) h.sofa.kids_pets = k && p ? "Both" : k ? "Kids" : p ? "Pets" : "Neither";
  if (h.home.smell) { h.bathroom.smell = h.home.smell; }
  return h;
}
export const roomQuestionsFor = (cat) => ROOMS.map((r) => ({ ...r, qs: r.qs.filter((q) => q.cats.includes(cat)) })).filter((r) => r.qs.length);

CARE.push(
  { when: (h) => /Polished wood/.test(h.home?.furniture || ""), cat: ["home"], text: "The furniture is polished wood. Please use a dry or lightly damp cloth, no harsh sprays.", surface: "polished wood", short: "Polished wood: dry or damp cloth" },
  { when: (h) => /Glass/.test(h.home?.furniture || ""), cat: ["home"], text: "Some tables have glass tops. Please use a soft cloth and handle with care.", surface: "glass tops", short: "Glass tops: soft cloth, care" },
  { when: (h) => /Glossy|Mirror/.test(h.home?.wardrobe || ""), cat: ["home"], text: "The wardrobe doors are glossy or mirrored. Please use a soft cloth only.", surface: "wardrobe", short: "Glossy wardrobe: soft cloth" },
  { when: (h) => /Wood/.test(h.home?.bedfloor || "") && !/Wood/.test(h.home?.floor || "x"), cat: ["home"], text: "The bedroom floor is wood or laminate. Please use very little water there.", surface: "bedroom floor", short: "Wooden bedroom floor: little water" },
  { when: (h) => h.home?.gymfloor === "Rubber mats", cat: ["home"], text: "The gym has rubber mats. Please use mild soap and water, no solvents.", surface: "rubber mats", short: "Rubber gym mats: mild soap only" },
  { when: (h) => /Padded|Both/.test(h.home?.gymgear || ""), cat: ["home"], text: "There are padded gym benches. Please wipe them gently; don't soak the padding.", surface: "gym benches", short: "Padded benches: gentle wipe" },
  { when: (h) => h.home?.balconyfloor === "Wooden deck", cat: ["home"], text: "The balcony has a wooden deck. Please use little water and no acid cleaners.", surface: "wooden deck", short: "Wooden deck: little water" },
  { when: (h) => h.home?.plants === "Yes", cat: ["home"], text: "There are plants on the balcony. Please don't spray cleaning products near them.", surface: "plants", short: "Plants: no spray nearby" },
  { when: (h) => h.home?.railing === "Glass", cat: ["home"], text: "The balcony railing is glass. Please use a soft cloth on it.", surface: "glass railing", short: "Glass railing: soft cloth" },
  { when: (h) => h.bathroom?.smell === "Yes", cat: ["bathroom", "kitchen", "sofa", "carpet", "mattress"], text: "Someone at home is sensitive to strong smells. Mild, low-smell products, please.", surface: "smell", short: "Sensitive to smells: mild products" },
);

// ---------------- "What could have been better?" ----------------
export const BETTER = [
  { id: "products", label: "Products", opts: [
    ["strong_smell", "Strong smell", "Please use mild, low-smell products."],
    ["residue", "Left residue or stickiness", "Please rinse or wipe off products fully at the end."],
    ["wrong_surface", "Not right for my surface", "Please check each product is safe for my surfaces before use."],
    ["too_few", "Brought too few products", "Please bring products for every task in the package."],
  ] },
  { id: "method", label: "Way of cleaning", opts: [
    ["rushed", "Felt rushed", "Please take the full time the package needs. I'd like to know the expected time before you start."],
    ["corners", "Missed corners and edges", "Please cover corners, edges and behind fittings."],
    ["too_wet", "Used too much water", "Please use less water, especially on wood and electrics."],
    ["harsh_scrub", "Used a harsh scrubber", "Please use soft sponges or cloths, no hard scrubbers."],
    ["no_move", "Didn't move small items", "Please lift small items to clean under them, and put them back."],
  ] },
  { id: "damage", label: "Damage", opts: [
    ["scratch", "Scratches", "Last time a surface got scratched. Please use only soft tools there."],
    ["stain", "Stains or discolouring", "Last time something got discoloured. Please test products on a hidden spot first."],
    ["broken", "Something broke", "Last time something broke. Please ask before moving fragile items."],
    ["water", "Water damage", "Last time water caused damage. Please keep water away from wood and electrics."],
  ] },
  { id: "time", label: "Time", opts: [
    ["late", "Arrived late", "Please let me know if you are running late."],
    ["too_long", "Took too long", "Please tell me the expected time at the start."],
    ["left_early", "Left early", "Please complete all tasks before leaving; let's check together."],
  ] },
  { id: "equipment", label: "Equipment", opts: [
    ["ladder", "No ladder or stool", "Please bring a ladder or stool for high areas like the ceiling and exhaust fan."],
    ["vacuum", "No vacuum or machine", "Please bring a vacuum or machine if the package uses one."],
    ["old_cloths", "Old or dirty cloths", "Please bring clean cloths and mops."],
  ] },
  { id: "talk", label: "Communication", opts: [
    ["scope", "Didn't explain what's included", "Please tell me what is included before starting."],
    ["extra_money", "Asked for extra money", "Please tell me about any extra charge before doing the work, through the app."],
    ["no_check", "Didn't check with me at the end", "Please walk me through the work at the end."],
  ] },
];
const BETTER_INDEX = Object.fromEntries(BETTER.flatMap((g) => g.opts.map(([id, label, ask]) => [id, { group: g.id, groupLabel: g.label, label, ask }])));
export const betterInfo = (id) => BETTER_INDEX[id];

// Reads the picked options and the free text, and returns expectations for the next visit.
export function analyseBetter(picked = [], text = "") {
  const out = picked.filter((id) => BETTER_INDEX[id]).map((id) => ({ id, from: BETTER_INDEX[id].label, ask: BETTER_INDEX[id].ask, source: "option" }));
  const have = new Set(picked);
  for (const clause of splitClauses(text)) {
    const r = readClause(clause), c = clause.toLowerCase();
    const add = (id) => { if (!have.has(id)) { have.add(id); out.push({ id, from: `"${clause.replace(/[.!]+$/, "")}"`, ask: BETTER_INDEX[id].ask, source: "text" }); } };
    if (r.smell || /smell|fumes|pungent/.test(c)) add("strong_smell");
    if (r.rush) add("rushed");
    if (/sticky|residue|film|patchy marks/.test(c)) add("residue");
    if (/scratch/.test(c)) add("scratch");
    if (/discolou?r|bleach|faded|stain(ed)? (my|the)/.test(c)) add("stain");
    if (/broke|broken|crack/.test(c)) add("broken");
    if (/ladder|stool|couldn'?t reach|could not reach|too high/.test(c)) add("ladder");
    if (/too much water|soaked|wet floor|flooded/.test(c)) add("too_wet");
    if (/scrubber|steel wool|sandpaper|wire brush/.test(c)) add("harsh_scrub");
    if (/late|delay/.test(c)) add("late");
    if (/extra (money|charge|cash)|asked for (money|cash)/.test(c)) add("extra_money");
    if (/corner|edges?/.test(c)) add("corners");
  }
  return out;
}
