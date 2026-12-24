# apps.guide-stoat.src.steps.32-editor_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.32-editor_2` (11 files, 1023 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.32. `skulkr scour report apps.guide-stoat.src.steps.32-editor_2` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       16 |       18.0 |    2.0 |     9.3% |       – |
| all sources | Chao2     |         5 |       16 |        5.0 |    2.0 |     9.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                | where                                                                                   | first | codex | severity |
|-----|---------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Modified clicks on a connection handle have no matching action                        | apps/guide-stoat/src/steps/32-editor/connect.ts:120 (connectContribution)               |     1 |     3 | low      |
| D2  | Connection drags snap to hidden boxes                                                 | apps/guide-stoat/src/steps/32-editor/centers.ts:16 (BOX_CENTERS.collect)                |     1 |     5 | medium   |
| D3  | Shift has no constraint to activate during a connection drag                          | apps/guide-stoat/src/steps/32-editor/connect.ts:69 (connectAction.invoker.start)        |     1 |     1 | low      |
| D4  | An image above a box prevents Connect from finding the box                            | apps/guide-stoat/src/steps/32-editor/connect.ts:62 (connectAction.invoker.start, boxAt) |     1 |     3 | medium   |
| D5  | Zoom commands can change magnification in the opposite direction                      | apps/guide-stoat/src/steps/32-editor/commands.ts:49 (useCommands, zoomBy)               |     1 |     1 | medium   |
| D6  | The overview bypasses the editor's minimum resize size                                | apps/guide-stoat/src/steps/32-editor/Stoat.tsx:299 (StoatEditor)                        |     1 |     4 | medium   |
| D7  | Style fields remain interactive for locked boxes                                      | apps/guide-stoat/src/steps/32-editor/StylePanel.tsx:32 (PaintRow)                       |     1 |     1 | low      |
| D8  | A paste with different omission reasons attributes every omission to the first reason | apps/guide-stoat/src/steps/32-editor/clipboard.ts:18 (omissionNote)                     |     1 |     3 | low      |
| D9  | Box labels keep their original layout box when the box is resized                     | apps/guide-stoat/src/steps/32-editor/document.ts:47 (label)                             |     1 |     2 | medium   |
| D10 | Recolor attempts to write locked boxes                                                | apps/guide-stoat/src/steps/32-editor/commands.ts:59 (useCommands)                       |     2 |     2 | medium   |
| D11 | An earlier Open can overwrite a newer document                                        | apps/guide-stoat/src/steps/32-editor/commands.ts:42 (useCommands)                       |     2 |     3 | medium   |
| D12 | A successful paste leaves a previous omission on the status line                      | apps/guide-stoat/src/steps/32-editor/Stoat.tsx:200 (StoatEditor)                        |     2 |     2 | low      |
| D13 | Add box remains available when its lane is locked                                     | apps/guide-stoat/src/steps/32-editor/Stoat.tsx:174 (StoatEditor)                        |     2 |     2 | medium   |
| D14 | The 100% command jumps away from the current page                                     | apps/guide-stoat/src/steps/32-editor/commands.ts:58 (useCommands)                       |     3 |     2 | medium   |
| D15 | Hiding a page in the tree leaves its paper visible                                    | apps/guide-stoat/src/steps/32-editor/Stoat.tsx:159 (StoatEditor)                        |     3 |     1 | low      |
| D16 | Renaming a page resets the overview's pan and zoom                                    | apps/guide-stoat/src/steps/32-editor/Stoat.tsx:217 (StoatEditor)                        |     4 |     1 | low      |
