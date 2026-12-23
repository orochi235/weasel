# forge.shell.loupe.capture: saturation

Repeated blind reviews of the area `forge.shell.loupe.capture` (6 files, 739 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: the next defect would cost about $0.32, over the limit of $0.29 (4× the $0.07 going rate). The next defect should cost about $0.32. `skulkr scour report forge.shell.loupe.capture` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.1 |
|   2 | codex  |        7 |   7 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $0.56 |    $0.08 |     2.2 |
|   3 | codex  |        6 |   3 |       12 |   9 |   3 |       21.0 |    9.0 |    45.0% | $0.45 |    $0.10 |     1.5 |
|   4 | codex  |        4 |   4 |       16 |  13 |   3 |       37.1 |   21.1 |    59.3% | $0.40 |    $0.10 |     1.7 |
|   5 | codex  |        3 |   0 |       16 |  10 |   6 |       22.7 |    6.7 |    35.0% | $0.41 |    $0.12 |     1.7 |
|   6 | codex  |        4 |   2 |       18 |  12 |   4 |       33.0 |   15.0 |    40.7% | $0.43 |    $0.13 |     1.8 |
|   7 | codex  |        4 |   1 |       19 |  12 |   4 |       34.4 |   15.4 |    36.0% | $0.35 |    $0.14 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        7 |        8.1 |    1.1 |    16.4% |       – |
| all sources | Chao2     |         8 |       19 |        7.0 |   15.8 |    36.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                | where                                                                                                                              | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A stale availability poll response can overwrite a newer successful capture's status, marking Pixels unavailable      | packages/forge/src/shell/loupe/captureClient.ts:46                                                                                 |     1 |     1 | low      |
| D2  | Live copies stop following scroll when a story replaces its scroll element, since the listener stays on the old child | packages/forge/src/shell/loupe/LiveCopies.tsx:149                                                                                  |     1 |     1 | low      |
| D3  | Changing the capture context can silently unpublish a mounted trial                                                   | packages/forge/src/shell/loupe/CaptureInputs.tsx:36 (CaptureInputs)                                                                |     2 |     1 | low      |
| D4  | The Compare menu makes disabled options selectable                                                                    | packages/forge/src/shell/loupe/CompareMenu.tsx:63 (compareChoices), packages/forge/src/shell/loupe/CompareMenu.tsx:47 (argChoices) |     2 |     1 | medium   |
| D5  | A workshop without a capture endpoint enables DPR comparisons in Difference                                           | packages/forge/src/shell/loupe/ForgeLoupe.tsx:83 (ForgeLoupe)                                                                      |     2 |     2 | medium   |
| D6  | A whole-config write from a Live copy bypasses comparison ownership                                                   | packages/forge/src/shell/loupe/LiveCopies.tsx:59 (covers)                                                                          |     2 |     2 | medium   |
| D7  | A stalled availability response prevents every subsequent poll                                                        | packages/forge/src/shell/loupe/captureClient.ts:47 (createCaptureClient)                                                           |     2 |     1 | medium   |
| D8  | Withdrawing an earlier publish can delete a later publish of the same inputs                                          | packages/forge/src/shell/loupe/captureContext.ts:55 (createCaptureTrials)                                                          |     2 |     2 | low      |
| D9  | A failed Live comparison stays failed after switching to valid comparison inputs                                      | packages/forge/src/shell/loupe/LiveCopies.tsx:53 (StoryCopy)                                                                       |     2 |     1 | medium   |
| D10 | A malformed capture status can escape as a non-string availability reason                                             | packages/forge/src/shell/loupe/captureClient.ts:73 (createCaptureClient)                                                           |     3 |     1 | low      |
| D11 | Closing Compare leaves its menu-host subscription active                                                              | packages/forge/src/shell/loupe/CompareMenu.tsx:166 (CompareMenu)                                                                   |     3 |     1 | low      |
| D12 | Opposite mode is named from the toolbar even when the story overrides its mode                                        | packages/forge/src/shell/loupe/ForgeLoupe.tsx:93 (ForgeLoupe)                                                                      |     3 |     1 | low      |
| D13 | A stalled capture POST can hold a lens request open indefinitely                                                      | packages/forge/src/shell/loupe/captureClient.ts:93 (take)                                                                          |     4 |     4 | medium   |
| D14 | Successful availability probes erase a Chromium launch failure                                                        | packages/forge/src/shell/loupe/captureClient.ts:67 (ask)                                                                           |     4 |     1 | medium   |
| D15 | The DPR menu and comparison label disagree when Difference has no available browser                                   | packages/forge/src/shell/loupe/CompareMenu.tsx:137 (showsPixels)                                                                   |     4 |     3 | low      |
| D16 | A copy can lose the trial's scroll position when its content grows after mount                                        | packages/forge/src/shell/loupe/LiveCopies.tsx:145 (LensCopy)                                                                       |     4 |     3 | medium   |
| D17 | Live copies can change the original trial's clock                                                                     | packages/forge/src/shell/loupe/LiveCopies.tsx:54 (StoryCopy)                                                                       |     6 |     1 | medium   |
| D18 | Seeking a paused timeline leaves a stationary Pixels lens on the old frame                                            | packages/forge/src/shell/loupe/CaptureInputs.tsx:33 (CaptureInputs)                                                                |     6 |     2 | medium   |
| D19 | A Live lens caption can retain an isolated story's previous global declaration                                        | packages/forge/src/shell/loupe/ForgeLoupe.tsx:91 (ForgeLoupe)                                                                      |     7 |     1 | low      |
