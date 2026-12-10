# apps.forge: saturation

Repeated blind reviews of the area `apps.forge` (24 files, 1264 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.29. `skulkr scour report apps.forge` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.1 |
|   2 | claude |        2 |   2 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $1.02 |    $0.30 |     1.8 |
|   3 | claude |        4 |   3 |        7 |   6 |   1 |       12.0 |    5.0 |    64.3% | $0.78 |    $0.28 |     2.3 |
|   4 | claude |        3 |   1 |        8 |   5 |   3 |       11.1 |    3.1 |    32.5% | $0.61 |    $0.32 |     1.7 |
|   5 | claude |        3 |   1 |        9 |   5 |   3 |       12.3 |    3.3 |    27.5% | $0.65 |    $0.36 |     1.9 |
|   6 | claude |        2 |   0 |        9 |   5 |   1 |       13.2 |    4.2 |    28.9% | $0.63 |    $0.43 |     1.7 |
|   7 | claude |        3 |   0 |        9 |   5 |   0 |       17.6 |    8.6 |    24.3% | $0.83 |    $0.52 |     2.3 |
|   8 | claude |        2 |   0 |        9 |   5 |   0 |       17.8 |    8.8 |    22.2% | $0.52 |    $0.58 |     1.4 |
|   9 | codex  |        1 |   0 |        9 |   4 |   1 |       11.7 |    2.7 |    17.1% | $0.22 |    $0.60 |     0.1 |
|  10 | codex  |        1 |   1 |       10 |   5 |   1 |       14.5 |    4.5 |    20.8% | $0.22 |    $0.56 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         2 |        2 |        2.5 |    0.5 |    33.3% |       – |
| all sources    | Chao2     |        10 |       10 |       10.0 |   21.0 |    67.7% |       – |
| codex × claude | Chapman   |         – |       10 |       31.0 |   21.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                    | where                                                                   | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Axe exception suppression keys only on file and rule, so an exception for one story's controls also hides the same violation in other stories of that file                | apps/forge/a11y.suite.tsx:63                                            |     1 |     1 |      0 | low      |
| D2  | Animation settling waits forever on a finite document-timeline animation with playbackRate zero, timing out the story before axe runs                                     | apps/forge/a11y.ring.ts:17                                              |     1 |     2 |      0 | low      |
| D3  | The focus-ring sweep takes its unfocused picture after start.focus() has scrolled the stop out of view, so the before/after comparison is wrong                           | apps/forge/a11y.ring.ts:85 (unringed)                                   |     2 |     0 |      4 | medium   |
| D4  | The ring sweep doesn't wait for a focus ring drawn on a pseudo-element to settle before capturing                                                                         | apps/forge/a11y.ring.ts:82 (unringed)                                   |     2 |     0 |      3 | medium   |
| D5  | The Tab walk silently stops after 40 stops, so focus stops past the 40th in a large story are never checked                                                               | apps/forge/a11y.ring.ts:73 (unringed, max = 40)                         |     3 |     0 |      5 | low      |
| D6  | Each hot update of the frame config module registers another vite:preloadError listener without removing the old one                                                      | apps/forge/forge.frame.tsx:15 (module top level)                        |     3 |     0 |      1 | low      |
| D7  | The valid density list is defined twice (DENSITIES and trialChoice), so the copies can drift apart                                                                        | apps/forge/themes.ts:35 (DENSITIES / trialChoice)                       |     3 |     0 |      4 | low      |
| D8  | The ring check compares each focus stop against styles captured before any earlier stop was focused, so the baseline is stale for later stops                             | apps/forge/a11y.ring.ts:63 (unringed)                                   |     4 |     0 |      1 | low      |
| D9  | The e2e scripts treat --help and unknown flags as input and run for real instead of printing usage or erroring                                                            | apps/forge/e2e/smoke.mjs:7 (argument parsing); apps/forge/e2e/csf.mjs:6 |     5 |     0 |      1 | low      |
| D10 | Focus-ring sweep skips portal-rendered story controls (checks only elements inside the story host), so a portal control with no visible focus indicator is never reported | apps/forge/a11y.ring.ts:103                                             |    10 |     1 |      0 | –        |
