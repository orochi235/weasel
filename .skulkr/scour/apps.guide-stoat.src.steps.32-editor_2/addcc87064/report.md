# apps.guide-stoat.src.steps.32-editor_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.32-editor_2` (5 files, 1023 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D22 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.28. `skulkr scour report apps.guide-stoat.src.steps.32-editor_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        9 |   9 |        9 |   9 |   0 |          – |      – |        – | $0.29 |    $0.03 |     1.8 |
|   2 | codex  |        7 |   4 |       13 |  10 |   3 |       21.3 |    8.3 |    39.1% | $0.43 |    $0.06 |     1.9 |
|   3 | codex  |        6 |   2 |       15 |   9 |   5 |       20.4 |    5.4 |    26.3% | $0.35 |    $0.07 |     1.4 |
|   4 | codex  |        8 |   1 |       16 |   6 |   7 |       17.9 |    1.9 |    11.3% | $0.43 |    $0.09 |     1.8 |
|   5 | codex  |        6 |   0 |       16 |   5 |   5 |       18.0 |    2.0 |     9.3% | $0.42 |    $0.12 |     1.7 |
|   6 | codex  |        6 |   6 |       22 |  11 |   5 |       32.1 |   10.1 |    22.2% | $0.56 |    $0.11 |     2.9 |
|   7 | codex  |        6 |   2 |       24 |  10 |   7 |       30.1 |    6.1 |    16.9% | $0.58 |    $0.13 |     3.2 |
|   8 | codex  |        7 |   3 |       27 |  11 |   8 |       33.6 |    6.6 |    16.6% | $0.58 |    $0.14 |     2.9 |
|   9 | codex  |        8 |   2 |       29 |   9 |  11 |       32.3 |    3.3 |    10.9% | $0.59 |    $0.15 |     3.0 |
|  10 | codex  |        5 |   1 |       30 |   9 |  10 |       33.6 |    3.6 |    10.6% | $0.49 |    $0.16 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       15.9 |    0.9 |     6.7% |       – |
| all sources | Chao2     |        10 |       30 |       10.0 |    3.6 |    10.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                    | where                                                                                   | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Modified clicks on a connection handle have no matching action                                            | apps/guide-stoat/src/steps/32-editor/connect.ts:120 (connectContribution)               |     1 |     3 | low      |
| D2  | Connection drags snap to hidden boxes                                                                     | apps/guide-stoat/src/steps/32-editor/centers.ts:16 (BOX_CENTERS.collect)                |     1 |     5 | medium   |
| D3  | Shift has no constraint to activate during a connection drag                                              | apps/guide-stoat/src/steps/32-editor/connect.ts:69 (connectAction.invoker.start)        |     1 |     1 | low      |
| D4  | An image above a box prevents Connect from finding the box                                                | apps/guide-stoat/src/steps/32-editor/connect.ts:62 (connectAction.invoker.start, boxAt) |     1 |     3 | medium   |
| D5  | Zoom commands can change magnification in the opposite direction                                          | apps/guide-stoat/src/steps/32-editor/commands.ts:49 (useCommands, zoomBy)               |     1 |     1 | medium   |
| D6  | The overview bypasses the editor's minimum resize size                                                    | apps/guide-stoat/src/steps/32-editor/Stoat.tsx:299 (StoatEditor)                        |     1 |     4 | medium   |
| D7  | Style fields remain interactive for locked boxes                                                          | apps/guide-stoat/src/steps/32-editor/StylePanel.tsx:32 (PaintRow)                       |     1 |     1 | low      |
| D8  | A paste with different omission reasons attributes every omission to the first reason                     | apps/guide-stoat/src/steps/32-editor/clipboard.ts:18 (omissionNote)                     |     1 |     3 | low      |
| D9  | Box labels keep their original layout box when the box is resized                                         | apps/guide-stoat/src/steps/32-editor/document.ts:47 (label)                             |     1 |     4 | medium   |
| D10 | Recolor attempts to write locked boxes                                                                    | apps/guide-stoat/src/steps/32-editor/commands.ts:59 (useCommands)                       |     2 |     2 | medium   |
| D11 | An earlier Open can overwrite a newer document                                                            | apps/guide-stoat/src/steps/32-editor/commands.ts:42 (useCommands)                       |     2 |     3 | medium   |
| D12 | A successful paste leaves a previous omission on the status line                                          | apps/guide-stoat/src/steps/32-editor/Stoat.tsx:200 (StoatEditor)                        |     2 |     2 | low      |
| D13 | Add box remains available when its lane is locked                                                         | apps/guide-stoat/src/steps/32-editor/Stoat.tsx:174 (StoatEditor)                        |     2 |     2 | medium   |
| D14 | The 100% command jumps away from the current page                                                         | apps/guide-stoat/src/steps/32-editor/commands.ts:58 (useCommands)                       |     3 |     2 | medium   |
| D15 | Hiding a page in the tree leaves its paper visible                                                        | apps/guide-stoat/src/steps/32-editor/Stoat.tsx:159 (StoatEditor)                        |     3 |     1 | low      |
| D16 | Renaming a page resets the overview's pan and zoom                                                        | apps/guide-stoat/src/steps/32-editor/Stoat.tsx:217 (StoatEditor)                        |     4 |     1 | low      |
| D17 | Pinching out after fitting a large page zooms in                                                          | apps/guide-stoat/src/steps/32-editor/commands.ts:16 (VIEWPORT)                          |     6 |     2 | medium   |
| D18 | The main camera cannot recover boxes beyond the page margin                                               | apps/guide-stoat/src/steps/32-editor/Stoat.tsx:162 (StoatEditor)                        |     6 |     3 | medium   |
| D19 | Snap to other boxes leaves connection snapping to boxes enabled                                           | apps/guide-stoat/src/steps/32-editor/connect.ts:76 (connectAction)                      |     6 |     2 | low      |
| D20 | A connection drag can commit into a replacement document                                                  | apps/guide-stoat/src/steps/32-editor/connect.ts:93 (connectAction)                      |     6 |     2 | medium   |
| D21 | New retains selection from the previous document                                                          | apps/guide-stoat/src/steps/32-editor/document.ts:119 (loadFirstDocument)                |     6 |     3 | medium   |
| D22 | The first page added to a pageless Stoat file uses Letter dimensions                                      | apps/guide-stoat/src/steps/32-editor/Stoat.tsx:152 (StoatEditor)                        |     6 |     5 | low      |
| D23 | Reopening a session can fit the main canvas to a hidden page                                              | apps/guide-stoat/src/steps/32-editor/Stoat.tsx:155 (StoatEditor)                        |     7 |     2 | medium   |
| D24 | A connection snaps to a clipped center and misses the visible box                                         | apps/guide-stoat/src/steps/32-editor/connect.ts:92 (connectAction.invoker.start.onEnd)  |     7 |     2 | medium   |
| D25 | The overview crops the page run after four ordinary pages                                                 | apps/guide-stoat/src/steps/32-editor/Stoat.tsx:222 (StoatEditor)                        |     8 |     2 | medium   |
| D26 | New and Open leave the overview zoomed and panned into the previous document                              | apps/guide-stoat/src/steps/32-editor/Stoat.tsx:223 (StoatEditor)                        |     8 |     3 | medium   |
| D27 | New and Open keep the previous document's ruler guides active                                             | apps/guide-stoat/src/steps/32-editor/Stoat.tsx:229 (StoatEditor)                        |     8 |     1 | low      |
| D28 | Toolbar zoom bypasses the main canvas's pan bounds                                                        | apps/guide-stoat/src/steps/32-editor/commands.ts:56 (useCommands)                       |     9 |     1 | medium   |
| D29 | Releasing a connection after undoing its source creates an invisible link                                 | apps/guide-stoat/src/steps/32-editor/connect.ts:93 (connectAction)                      |     9 |     1 | low      |
| D30 | A connection can snap to the center of a box obscured by another box and link to the covering box instead | apps/guide-stoat/src/steps/32-editor/connect.ts:76 (connectAction)                      |    10 |     1 | medium   |
