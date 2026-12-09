// Optional in-browser AI model. It downloads once from the public Hugging Face hub and runs on this device.
// Nothing the customer types is sent anywhere. If the model cannot load, CleanProof keeps working with its rules.
import { splitClauses, ZS_LABELS } from "./engine.js";

const TJS = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm";
export const MODEL_ID = "Xenova/nli-deberta-v3-xsmall";
const st = { pipe: null, state: "off", pct: 0, error: null, subs: new Set() };
export const aiStatus = () => ({ state: st.state, pct: st.pct, error: st.error });
export const onAI = (fn) => st.subs.add(fn);
const emit = () => st.subs.forEach((f) => f(aiStatus()));

export async function loadAI() {
  if (st.pipe) return st.pipe;
  st.state = "loading"; st.pct = 0; st.error = null; emit();
  try {
    const { pipeline } = await import(TJS);
    const files = {};
    st.pipe = await pipeline("zero-shot-classification", MODEL_ID, {
      dtype: "q8",
      progress_callback: (p) => {
        if (p.status === "progress" && p.total) {
          files[p.file] = [p.loaded, p.total];
          const [l, t] = Object.values(files).reduce((a, [x, y]) => [a[0] + x, a[1] + y], [0, 0]);
          st.pct = Math.round((100 * l) / t); emit();
        }
      },
    });
    st.state = "ready"; emit();
    return st.pipe;
  } catch (e) {
    st.state = "error"; st.error = String(e.message || e); emit();
    throw e;
  }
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
