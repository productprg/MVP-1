# AI note-reader evaluation

Run: 2026-12-12T19:13:19.427Z
Model: Xenova/nli-deberta-v3-xsmall (q8) via @huggingface/transformers 4.3.2, in headless Chromium
Labels: builder, before the model was run (not blind, not customer-written)

- Model loaded: **yes** in 4.3 s (cold download on the runner)
- Notes: 27
- Rules only: **17/27 notes exactly right** (63%); expected findings found 16/24; wrong extra findings 5
- Rules + AI model (as in the app): **19/27 notes exactly right** (70%); expected findings found 19/24; wrong extra findings 5
- AI model alone (outcome, single-clause notes, 0.6 threshold): **10/23** (44%)

## By type (exact notes)

| Type | Notes | Rules only | Rules + model |
|---|---|---|---|
| clear miss | 5 | 4 | 4 |
| praise | 4 | 3 | 4 |
| partly / marks remain | 4 | 1 | 1 |
| damage | 3 | 3 | 3 |
| out of package | 3 | 1 | 1 |
| mixed | 3 | 0 | 1 |
| no need | 2 | 2 | 2 |
| vague | 3 | 3 | 3 |

## Per note

| ID | Note | Expected | Rules only | Rules + model | Model alone (top label, score) |
|---|---|---|---|---|---|
| M1 | The mirror was not cleaned at all. | mirror:missed | mirror:missed ✓ | mirror:missed ✓ | damage (0.33) |
| M2 | They skipped the exhaust fan. | exhaust:missed | exhaust:missed ✓ | exhaust:missed ✓ | missed (0.45) |
| M3 | The chimney was left untouched. | chimney:missed | chimney:missed ✓ | chimney:missed ✓ | missed (0.26) |
| M4 | Nobody wiped the stove. | stove:missed | (nothing) ✗ | (nothing) ✗ | missed (0.31) |
| M5 | Drain was ignored completely. | drain:missed | drain:missed ✓ | drain:missed ✓ | missed (0.45) |
| G1 | The toilet is sparkling clean now. | toilet:good | toilet:good ✓ | toilet:good ✓ | good (0.83) |
| G2 | Counter looks brand new. | counter:good | counter:good ✓ | counter:good ✓ | good (0.86) |
| G3 | Great job overall, very happy. | (nothing) | (nothing) ✓ | (nothing) ✓ | damage (0.48) |
| G4 | Shower glass is crystal clear. | glass:good | (nothing) ✗ | glass:good ✓ | good (0.76) |
| P1 | The taps still have white marks. | taps:remains | taps:remains, hard_water:remains ✗ | taps:remains, hard_water:remains ✗ | damage (0.33) |
| P2 | Only half of the wall tiles were scrubbed. | wall_tiles:partly | wall_tiles:partly ✓ | wall_tiles:partly ✓ | partly (0.55) |
| P3 | Oil stains are still on the tiles behind the stove. | tiles:remains | stove:remains, tiles:remains ✗ | stove:remains, tiles:remains ✗ | remains (0.35) |
| P4 | The floor was done in a hurry, corners are still dirty. | floor:partly | floor:remains, ceiling:remains ✗ | floor:remains, ceiling:remains ✗ | remains (0.3) |
| D1 | They scratched the chrome tap with a hard scrubber. | taps:damage | taps:damage ✓ | taps:damage ✓ | damage (0.52) |
| D2 | Acid cleaner left a dull patch on the counter. | counter:damage | counter:damage ✓ | counter:damage ✓ | damage (0.42) |
| D3 | The mirror got cracked during cleaning. | mirror:damage | mirror:damage ✓ | mirror:damage ✓ | damage (0.51) |
| O1 | He said the ceiling is not included in this package. | ceiling:not_in_package | ceiling:not_in_package ✓ | ceiling:not_in_package ✓ | not_in_package (0.61) |
| O2 | Inside of the cabinets is extra, they told me. | cabinets_in:not_in_package | (nothing) ✗ | (nothing) ✗ | remains (0.29); remains (0.46) |
| O3 | Window cleaning costs extra so they left it. | window:not_in_package | (nothing) ✗ | (nothing) ✗ | remains (0.42) |
| X1 | Floor was spotless but the taps still have white marks. | floor:good, taps:remains | taps:remains, hard_water:remains, floor:good ✗ | taps:remains, hard_water:remains, floor:good ✗ | good (0.96); remains (0.34) |
| X2 | He did the counter nicely, though the sink was not touched. | counter:good, sink:missed | sink:missed ✗ | sink:missed, counter:good ✓ | good (0.8); missed (0.57) |
| X3 | Toilet is clean. The mirror has streaks left on it. | toilet:good, mirror:remains | (nothing) ✗ | toilet:good ✗ | good (0.9); remains (0.34) |
| N1 | No need for another cleaning right now. | (nothing) | (nothing) ✓ | (nothing) ✓ | missed (0.26) |
| N2 | My house help will manage the kitchen from now. | (nothing) | (nothing) ✓ | (nothing) ✓ | damage (0.48) |
| V1 | It was okay I guess. | (nothing) | (nothing) ✓ | (nothing) ✓ | remains (0.51) |
| V2 | Could have been better. | (nothing) | (nothing) ✓ | (nothing) ✓ | damage (0.42) |
| V3 | Aaj ka kaam theek tha. | (nothing) | (nothing) ✓ | (nothing) ✓ | remains (0.54) |
