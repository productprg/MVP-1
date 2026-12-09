# CleanProof

**Every clean makes the next one better.**

CleanProof is a concept phone app (customer side) for home cleaning. Live: https://gangulapallavi.github.io/MVP-1/


Built as the Part 5 MVP of a product case study on repeat bookings. Not made by, or linked to, Urban Company.

## The flow
1. **Home**: pick a cleaning (bathroom, kitchen, full home, sofa, carpet, mattress). A "Personalised for you" bundle appears after the first visit.
2. **Book**: 2–5 quick questions about surfaces (floor, walls, taps, sofa or carpet material).
3. **After the visit**: tick every task as Covered, Partly, Not covered or Not in my package (required). Notes like "they forgot the ceiling" add new tasks. Optional before/after photos.
4. **Next visit**: suggested in 30, 45 or 60 days (earlier when more was missed), with a calendar reminder.
5. **Rate**: the professional is rated only on the work that was covered.
6. **Bundle**: missed tasks become extra focus at no extra cost; tasks outside the package become add-ons (usual add-on price, no new prices).

## How the AI works
- **Rules** (always on): a lexicon reader for areas, outcomes, damage, package words and time pressure. English and some Hinglish.
- **Optional in-browser model**: `Xenova/nli-deberta-v3-xsmall` (zero-shot) via Transformers.js. Downloads once (about 40 MB) and runs on the device.
- No server, no API key. Records stay in the browser (localStorage) only if the user agrees; they can download or delete them.

## What it does not do
No booking, no messages to the company or professionals, no account access, no scraping, no discounts or price changes, no tracking of professionals (the scoped rating stays on the device), no chemical advice, no photo analysis.

## Evidence
Numbers on the About tab come from the [UC Discovery Engine](https://gangulapallavi.github.io/UC-Discovery-Engine-NL/) (124 cleaning posts). The sample home is made up and labelled as such.

## Run locally
```
python3 -m http.server 8000
```
Tests: `node tests/engine.test.mjs`
