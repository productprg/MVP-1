# CleanProof

**Your home, remembered.**

CleanProof is a concept phone app (customer side) for home cleaning. Live: https://gangulapallavi.github.io/MVP-1/

Built as the Part 5 MVP of a product case study on repeat bookings (goal: % of customers who book again within 90 days). Not made by, or linked to, Urban Company.

## The problem it targets
Nothing carries over from one visit to the next, so the customer can't be sure the next visit will fit their home. The next need goes to someone who already knows the house. CleanProof gives every visit a memory of this home, owned by the customer.

## Layout
On a laptop: the left panel lists every tab and feature; the phone sits in the middle; the right panel is a 12-step guided tour (what to tap next and why), with "How CleanProof decided" (the AI steps) and guardrail metrics. Only the side panels scroll. On a phone, only the app shows.

## The flow
1. **Your record of this visit**: the app opens on the completed service. Every task starts ticked; the customer unticks what was not done (and can mark it "Not in my package"). Notes like "they forgot the ceiling" add tasks. "What could have been better?" (products, way of cleaning, damage, time, equipment, communication, or free text) becomes expectations for the next visit. Optional before/after photos. This record is the customer's own; it is not a rating.
2. **Next date**: one suggested date (30, 45 or 60 days; sooner when more was missed), small chips to change it, or **Not needed**. A test-to-learn helper, not the core idea.
3. **Rate your service**: the app's usual star rating, unchanged.
4. **Visit record**: covered / partly / not covered / outside package, expected vs actual, and "Have you booked any home service since?" (self-reported signal).
5. **Need check**: before any bundle, why is the customer back? New need → bundle. Last visit's leftover → Help, no paid suggestion. House help / just looking → nothing.
6. **Regular vs Personalised**: missed tasks get extra focus at no extra cost; outside-package tasks become add-ons at the usual add-on price; what went well is kept. **Not needed right now** closes it with no reminder.
7. **Book**: "Fit to my home" lets the customer choose to share their home details with the booking, plus "What matters most this time?".
8. **My home notes**: an editable list from home details and past visits. "Share with this booking" is off by default.

## Account
- **Profile**: name, number, address (on this phone only). Save; pencil to edit.
- **My home**: room tabs (bathroom, kitchen, living room, bedroom, gym, balcony, household) with material questions; Save; pencil to edit. **Things I noticed**: note a leaking tap, AC issue, pests and so on, with which service UC offers. No book button, no reminder.
- **What works**: what CleanProof learned (keep, focus, care, outside package). Pencil to remove anything wrong.

## Guardrails
- Need check before any paid suggestion; leftovers go to Help.
- "Not needed" on the next date and on the bundle. The right panel counts these taps and how often the bundle is chosen when shown. A high "Not needed" rate means the product is pushing too hard.
- Rating unchanged; the record never scores the professional. Home notes are shared only by the customer's choice.

## How the AI works
- **Rules** (always on): a lexicon reader for areas, outcomes, damage, package words and time pressure, in English and some Hinglish.
- **Optional in-browser model**: `Xenova/nli-deberta-v3-xsmall` (zero-shot) via Transformers.js. It downloads once (about 40 MB) and runs on the device.
- No server and no API key. Records stay in the browser (localStorage) only if the user agrees, and can be downloaded or deleted.

## Does the AI choose right?
`tests/scenarios.json` holds 20 hand-labelled scenarios (need routing, outcome reading, extra tasks, next date), scored on every push (target 90%). The first run scored 18/20; two rule gaps were fixed. The cases were written by the builder, so a blind set from real users is the next step.

## What it does not do
No booking, no messages to the company or professionals, no account access, no scraping, no discounts or price changes, no change to ratings or how professionals are managed, no chemical advice, no photo analysis.

## Evidence
Problem evidence comes from the [UC Discovery Engine](https://gangulapallavi.github.io/UC-Discovery-Engine-NL/). The sample home is made up and labelled as such.

## Run locally
```
python3 -m http.server 8000
```
Tests: `node tests/engine.test.mjs`, `node tests/scenarios.test.mjs`, and `node tests/e2e.cjs` (browser flow + AI model).

Design: styled like a typical home-services app (black, white, purple; Inter). Concept prototype, not affiliated with Urban Company.
