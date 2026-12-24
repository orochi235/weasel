# apps.forge: saturation

Repeated blind reviews of the area `apps.forge` (25 files, 1264 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.32, or 40 occasions have run.
Stopped: D12 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report apps.forge` rewrites this file from the ledger.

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
|  11 | codex  |        6 |   6 |       16 |  11 |   1 |       41.0 |   25.0 |    37.3% | $0.31 |    $0.37 |     1.4 |
|  12 | codex  |        5 |   3 |       19 |  12 |   3 |       41.0 |   22.0 |    33.8% | $0.34 |    $0.33 |     1.5 |
|  13 | codex  |        7 |   3 |       22 |  11 |   7 |       30.0 |    8.0 |    24.3% | $0.35 |    $0.30 |     1.6 |
|  14 | codex  |        6 |   2 |       24 |  12 |   5 |       37.4 |   13.4 |    24.0% | $0.32 |    $0.29 |     1.5 |
|  15 | codex  |        7 |   3 |       27 |  13 |   6 |       40.1 |   13.1 |    22.6% | $0.37 |    $0.27 |     1.7 |
|  16 | codex  |        6 |   2 |       29 |  14 |   6 |       44.3 |   15.3 |    22.1% | $0.40 |    $0.27 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       19 |       25.8 |    6.8 |    19.9% |       – |
| all sources    | Chao2     |        16 |       29 |       16.0 |  154.0 |    84.2% |       – |
| codex × claude | Chapman   |         – |       29 |      183.0 |  154.0 |        – |       0 |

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
| D11 | Scheme tracking drops the theme cleanup when a story host detaches                                                                                                        | apps/forge/mode.ts:48 (followScheme)                                    |    11 |     3 |      0 | medium   |
| D12 | Replacing the frame config loses the cleanup for the themes it had applied                                                                                                | apps/forge/mode.ts:32 (followScheme)                                    |    11 |     5 |      0 | medium   |
| D13 | The focus-ring sweep can silently pass a portaled input without comparing its appearance                                                                                  | apps/forge/a11y.ring.ts:93 (testPortalRing)                             |    11 |     1 |      0 | medium   |
| D14 | A single broken export keeps the file's healthy exports out of the accessibility sweep                                                                                    | apps/forge/a11y.suite.tsx:30 (judgeFile)                                |    11 |     2 |      0 | medium   |
| D15 | The Weight global stops at the Labkit story wrapper and does not reach the story inside                                                                                   | apps/forge/fonts.ts:236 (fontRule)                                      |    11 |     2 |      0 | medium   |
| D16 | An in-progress smoke database read can outlive the polling deadline                                                                                                       | apps/forge/e2e/smoke.mjs:90 (trialSaved polling)                        |    11 |     1 |      0 | low      |
| D17 | The unswept check can still pass after the recorded rendering fault has been fixed, so a stale unswept entry goes unreported                                              | apps/forge/a11y.suite.tsx:37 (judgeFile)                                |    12 |     4 |      0 | medium   |
| D18 | Font overrides leave the React theme context reporting the original font family                                                                                           | apps/forge/forge.frame.tsx:43 (TrialTheme)                              |    12 |     3 |      0 | medium   |
| D19 | The smoke script's persisted mode can pass without a persistent browser profile                                                                                           | apps/forge/e2e/smoke.mjs:19 (smoke script)                              |    12 |     3 |      0 | low      |
| D20 | A story-scoped axe exception can go stale for an individual story without being reported                                                                                  | apps/forge/a11y.suite.tsx:64 (judgeFile)                                |    13 |     2 |      0 | low      |
| D21 | The focus-ring test can treat a portal item that has been removed as visibly focused                                                                                      | apps/forge/a11y.ring.ts:75 (testRing)                                   |    13 |     1 |      0 | medium   |
| D22 | Two different base themes with the same name get the same cached font theme                                                                                               | apps/forge/fonts.ts:159 (fontTheme)                                     |    13 |     1 |      0 | low      |
| D23 | Smoke save verification can match a different trial's record, so it can pass without the intended trial having been saved                                                 | apps/forge/e2e/smoke.mjs:53 (trialSaved)                                |    14 |     1 |      0 | low      |
| D24 | An invisible outline can satisfy the focus-ring sweep, so a stop with no visible focus indicator passes                                                                   | apps/forge/a11y.ring.ts:75 (testRing)                                   |    14 |     2 |      0 | medium   |
| D25 | The focus sweep treats a focus trap as proof of a visible ring, so a trapped stop with no focus indicator passes                                                          | apps/forge/a11y.ring.ts:71 (testRing)                                   |    15 |     2 |      0 | medium   |
| D26 | The smoke check leaks its launched browser if context or page creation fails                                                                                              | apps/forge/e2e/smoke.mjs:19 (script entry)                              |    15 |     1 |      0 | low      |
| D27 | The CSF check can log success even though a page error occurred during screenshot capture                                                                                 | apps/forge/e2e/csf.mjs:33 (script entry)                                |    15 |     1 |      0 | low      |
| D28 | The accessibility sweep silently skips isolated Select stories, so they are never checked                                                                                 | apps/forge/a11y.suite.tsx:55 (judgeFile)                                |    16 |     1 |      0 | low      |
| D29 | An IndexedDB read error leaves an open database connection on every smoke retry                                                                                           | apps/forge/e2e/smoke.mjs:60 (trialSaved)                                |    16 |     1 |      0 | low      |
