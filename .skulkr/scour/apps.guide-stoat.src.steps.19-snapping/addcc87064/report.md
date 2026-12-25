# apps.guide-stoat.src.steps.19-snapping: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.19-snapping` (22 files, 1478 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.55, or 40 occasions have run.
Stopped: D8 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.33. `skulkr scour report apps.guide-stoat.src.steps.19-snapping` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        9 |   9 |        9 |   9 |   0 |          – |      – |        – | $0.26 |    $0.03 |     1.7 |
|   2 | codex  |        8 |   4 |       13 |   9 |   4 |       18.1 |    5.1 |    28.0% | $0.37 |    $0.05 |     1.6 |
|   3 | codex  |        8 |   0 |       13 |   5 |   4 |       15.1 |    2.1 |    11.1% | $0.39 |    $0.08 |     1.6 |
|   4 | codex  |       10 |   3 |       16 |   8 |   1 |       26.5 |   10.5 |    21.1% | $0.44 |    $0.09 |     2.1 |
|   5 | codex  |        7 |   1 |       17 |   9 |   0 |       45.8 |   28.8 |    20.2% | $0.38 |    $0.11 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       17 |       45.8 |   28.8 |    20.2% |       – |
| all sources | Chao2     |         5 |       17 |        5.0 |   28.8 |    20.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                             | where                                                                            | first | codex | severity |
|-----|--------------------------------------------------------------------|----------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Start’s color slider reports blue when Start has a gradient        | apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:223 (StoatEditor)               |     1 |     5 | medium   |
| D2  | The overview permits resizing below the main canvas’s minimum      | apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:284 (StoatEditor)               |     1 |     3 | medium   |
| D3  | Sidebar width can clip the overview at its own allowed minimum     | apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:83 (StoatEditor sidebar limits) |     1 |     1 | low      |
| D4  | The color slider throws when Start is locked                       | apps/guide-stoat/src/steps/19-snapping/edits.ts:71 (setBoxColor)                 |     1 |     4 | medium   |
| D5  | Add box remains enabled when the boxes layer is locked             | apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:165 (StoatEditor)               |     1 |     5 | medium   |
| D6  | Connection drags can snap to invisible boxes                       | apps/guide-stoat/src/steps/19-snapping/centers.ts:16 (BOX_CENTERS.collect)       |     1 |     4 | medium   |
| D7  | Opening a document leaves the previous document’s guides active    | apps/guide-stoat/src/steps/19-snapping/rulers.ts:12 (useRulers)                  |     1 |     1 | medium   |
| D8  | A modified click on a connection handle has no matching action     | apps/guide-stoat/src/steps/19-snapping/connect.ts:112 (connectContribution)      |     1 |     5 | low      |
| D9  | History can show a step from the previous document                 | apps/guide-stoat/src/steps/19-snapping/HistoryPanel.tsx:16 (HistoryPanel)        |     1 |     1 | low      |
| D10 | Resizing the sidebar can push panels beyond the editor             | apps/guide-stoat/src/steps/19-snapping/Stoat.css:78 (.stoat-main)                |     2 |     1 | medium   |
| D11 | Open accepts scene documents whose node data Stoat cannot render   | apps/guide-stoat/src/steps/19-snapping/file.ts:29 (openFromFile)                 |     2 |     3 | medium   |
| D12 | Recolor attempts to edit locked boxes                              | apps/guide-stoat/src/steps/19-snapping/edits.ts:48 (recolor)                     |     2 |     4 | medium   |
| D13 | A non-box above a target masks it from Connect                     | apps/guide-stoat/src/steps/19-snapping/connect.ts:50 (boxAt)                     |     2 |     1 | medium   |
| D14 | Add box can report that there is space when every slot is occupied | apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:166 (StoatEditor)               |     4 |     1 | low      |
| D15 | Resizing a box leaves its label at the old center                  | apps/guide-stoat/src/steps/19-snapping/drawBox.ts:74 (LABEL_PAINTER)             |     4 |     1 | medium   |
| D16 | Clicking an unavailable box row clears the existing selection      | apps/guide-stoat/src/steps/19-snapping/SelectionList.tsx:40 (SelectionList)      |     4 |     1 | low      |
| D17 | A slow Open can replace the document chosen by a later Open        | apps/guide-stoat/src/steps/19-snapping/file.ts:29 (openFromFile)                 |     5 |     1 | medium   |
