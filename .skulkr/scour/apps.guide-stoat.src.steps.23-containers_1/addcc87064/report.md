# apps.guide-stoat.src.steps.23-containers_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.23-containers_1` (12 files, 994 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.55, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.32. `skulkr scour report apps.guide-stoat.src.steps.23-containers_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.23 |    $0.04 |     1.5 |
|   2 | codex  |        5 |   2 |        8 |   5 |   3 |       10.1 |    2.1 |    20.7% | $0.40 |    $0.08 |     1.7 |
|   3 | codex  |        5 |   2 |       10 |   6 |   2 |       16.0 |    6.0 |    28.1% | $0.34 |    $0.10 |     1.3 |
|   4 | codex  |        7 |   3 |       13 |   7 |   2 |       22.2 |    9.2 |    25.6% | $0.41 |    $0.11 |     1.9 |
|   5 | codex  |        6 |   1 |       14 |   6 |   4 |       17.6 |    3.6 |    15.5% | $0.39 |    $0.13 |     1.7 |
|   6 | codex  |        7 |   0 |       14 |   3 |   7 |       14.5 |    0.5 |     4.3% | $0.38 |    $0.15 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       14 |       14.5 |    0.5 |     4.3% |       – |
| all sources | Chao2     |         6 |       14 |        6.0 |    0.5 |     4.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                           | where                                                                         | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Hiding a page leaves its paper and caption visible                                               | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:114 (StoatEditor)          |     1 |     5 | medium   |
| D2  | The Start color slider reports blue when Start has a different fill                              | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:214 (StoatEditor)          |     1 |     5 | medium   |
| D3  | The grid field promises CSS units it cannot read                                                 | apps/guide-stoat/src/steps/23-containers/GridField.tsx:3 (SPACING_DISPLAY)    |     1 |     1 | low      |
| D4  | Canceling a Start color drag leaves its history entry open                                       | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:215 (StoatEditor)          |     1 |     2 | medium   |
| D5  | The sidebar can be resized narrower than its overview canvas                                     | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:271 (StoatEditor)          |     1 |     2 | medium   |
| D6  | The dispatch log can drop the input that switches canvases                                       | apps/guide-stoat/src/steps/23-containers/DispatchLog.tsx:79 (DispatchLog)     |     1 |     4 | medium   |
| D7  | Resizing through Overview bypasses the main canvas's minimum box size                            | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:268 (StoatEditor)          |     2 |     5 | medium   |
| D8  | The dispatch log collapses to zero height in a short window                                      | apps/guide-stoat/src/steps/23-containers/Stoat.css:93 (.stoat-dispatches)     |     2 |     2 | medium   |
| D9  | Canceling a Start color drag can replace the original gradient with blue instead of restoring it | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:214 (StoatEditor)          |     3 |     2 | medium   |
| D10 | Widening the sidebar can push its controls outside the editor frame                              | apps/guide-stoat/src/steps/23-containers/Stoat.css:56 (.stoat-side)           |     3 |     2 | medium   |
| D11 | Clicking an unavailable box in the selection list clears a valid selection                       | apps/guide-stoat/src/steps/23-containers/SelectionList.tsx:72 (SelectionList) |     4 |     2 | medium   |
| D12 | The Start color slider remains actionable after Start is deleted                                 | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:211 (StoatEditor)          |     4 |     1 | low      |
| D13 | Dragging the color slider while Start is locked throws                                           | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:215 (StoatEditor)          |     4 |     2 | medium   |
| D14 | A drawn box's label loses centering when the box is resized                                      | apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx:48 (BoxInsert)         |     5 |     1 | medium   |
