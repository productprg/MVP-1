# CleanProof

**Every clean makes the next one better.**

CleanProof is a concept phone app (customer side) for home cleaning. Live: https://gangulapallavi.github.io/MVP-1/


Built as the Part 5 MVP of a product case study on repeat bookings. Not made by, or linked to, Urban Company.

## Layout
On a laptop: left panel lists every tab and feature (fixed); the phone is in the middle; the right panel is a 12-step guided tour that says what to tap next and why, and highlights that button in the phone.

## The flow
0. **Need check**: before any bundle, one tap (or a sentence) on why the customer is back. New need → bundle. Only last visit's leftover → Help on that booking, no paid suggestion. House help can manage / just looking → nothing suggested.
1. **Home**: pick a cleaning (bathroom, kitchen, full home, sofa, carpet, mattress). A "Personalised for you" bundle appears after the first visit.
2. **Book**: "Fit to my home" brings in the Account → My home answers (rooms: bathroom, kitchen, living room, bedroom, gym, balcony, household), and "What matters most this time?" (up to 3 tasks).
3. **After the visit**: the app opens on "Service completed". Every task starts ticked; the customer unticks what was not done (and can mark it "Not in my package"). Notes like "they forgot the ceiling" add new tasks. "What could have been better?" (products, way of cleaning, damage, time, equipment, communication, or free text) becomes expectations for the next visit. Optional before/after photos.
4. **Next visit**: suggested in 30, 45 or 60 days (earlier when more was missed), with a calendar reminder.
5. **Expected vs actual**: the chosen priorities are compared with what happened. A "How CleanProof decided" trace shows each step (extract_outcome, find_extra_tasks, check_conflicts, compare_expectations, suggest_next, classify_need, make_bundle).
6. **Booked again?**: the visit record asks whether any home service was booked since (self-reported leading indicator).
7. **Rate**: the professional is rated only on the work that was covered.
8. **Bundle**: missed tasks become extra focus at no extra cost; tasks outside the package become add-ons (usual add-on price, no new prices).

## How the AI works
- **Rules** (always on): a lexicon reader for areas, outcomes, damage, package words and time pressure. English and some Hinglish.
- **Optional in-browser model**: `Xenova/nli-deberta-v3-xsmall` (zero-shot) via Transformers.js. Downloads once (about 40 MB) and runs on the device.
- No server, no API key. Records stay in the browser (localStorage) only if the user agrees; they can download or delete them.

## Does the AI choose right?
`tests/scenarios.json` holds 20 hand-labelled scenarios (need routing, outcome reading, extra tasks, next date). `tests/scenarios.test.mjs` scores them on every push (target 90%, from the spec). The first run scored 18/20; two rule gaps were fixed ("redone", lists like "the ceiling and the window"). The cases were written by the builder, so a blind set from real users is the next step.

## What it does not do
No booking, no messages to the company or professionals, no account access, no scraping, no discounts or price changes, no tracking of professionals (the scoped rating stays on the device), no chemical advice, no photo analysis.

## Evidence
Numbers on the About tab come from the [UC Discovery Engine](https://gangulapallavi.github.io/UC-Discovery-Engine-NL/) (124 cleaning posts). The sample home is made up and labelled as such.

## Run locally
```
python3 -m http.server 8000
```
Tests: `node tests/engine.test.mjs`, `node tests/scenarios.test.mjs`, and `node tests/e2e.cjs` (browser flow + AI model).

Design: styled like a typical home-services app (black, white, purple; Inter). Concept prototype, not affiliated with Urban Company.
