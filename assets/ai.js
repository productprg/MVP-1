// Optional in-browser AI model. It downloads once from the public Hugging Face hub and runs on this device.
// Nothing the customer types is sent anywhere. If the model cannot load, CleanProof keeps working with its rules.
import { splitClauses, ZS_LABELS } from "./engine.js";

const TJS = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm";
export const MODEL_ID = "Xenova/nli-deberta-v3-xsmall";
const st = { pipe: null, state: "off", pct: 0, error: null, subs: new Set() };
export const aiStatus = () => ({ state: st.state, pct: st.pct, error: st.error });
export const onAI = (fn) => st.subs.add(fn);
const emit = () => st.subs.forEach((f) => f(aiStatus()));

let loading = null;
const timeout = (ms, msg) => new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms));
// Loads once. Never loops: if the download stalls for 45 s (or the library can't be fetched in 30 s), it stops with a clear error.
export function loadAI() {
  if (st.pipe) return Promise.resolve(st.pipe);
  if (loading) return loading;
  st.state = "loading"; st.pct = 0; st.error = null; emit();
  let last = Date.now(), timer;
  const stall = new Promise((_, rej) => { timer = setInterval(() => { if (Date.now() - last > 45000) rej(new Error("The download stopped responding.")); }, 3000); });
  const run = (async () => {
    const { pipeline } = await Promise.race([import(TJS), timeout(30000, "The AI library could not be reached.")]);
    const files = {};
    return pipeline("zero-shot-classification", MODEL_ID, {
      dtype: "q8",
      progress_callback: (p) => {
        last = Date.now();
        if (p.status === "progress" && p.total) {
          files[p.file] = [p.loaded, p.total];
          const [l, t] = Object.values(files).reduce((a, [x, y]) => [a[0] + x, a[1] + y], [0, 0]);
          const pct = Math.round((100 * l) / t); if (pct !== st.pct) { st.pct = pct; emit(); }
        }
      },
    });
  })();
  loading = Promise.race([run, stall]).then((pipe) => {
    clearInterval(timer); st.pipe = pipe; st.state = "ready"; loading = null; emit(); return pipe;
  }, (e) => {
    clearInterval(timer); st.state = "error"; st.error = String(e.message || e); loading = null; emit(); throw e;
  });
  return loading;
}

// Returns { clause: {outcome, score} } for each clause of the notes.
export async function readNotesWithAI(notes) {
  if (!st.pipe) return null;
  const labels = Object.keys(ZS_LABELS);
  const out = {};
  for (const c of splitClauses(notes)) {
    const r = await st.pipe(c, labels, { hypothesis_template: "In this sentence, an area {}.", multi_label: false });
    out[c] = { outcome: ZS_LABELS[r.labels[0]], score: r.scores[0] };
  }
  return out;
}
