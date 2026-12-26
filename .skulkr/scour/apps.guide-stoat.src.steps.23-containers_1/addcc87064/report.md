# apps.guide-stoat.src.steps.23-containers_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.23-containers_1` (9 files, 994 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`, `carryover`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D17 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.40. `skulkr scour report apps.guide-stoat.src.steps.23-containers_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source    | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|-----------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex     |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.23 |    $0.04 |     1.5 |
|   2 | codex     |        5 |   2 |        8 |   5 |   3 |       10.1 |    2.1 |    20.7% | $0.40 |    $0.08 |     1.7 |
|   3 | codex     |        5 |   2 |       10 |   6 |   2 |       16.0 |    6.0 |    28.1% | $0.34 |    $0.10 |     1.3 |
|   4 | codex     |        7 |   3 |       13 |   7 |   2 |       22.2 |    9.2 |    25.6% | $0.41 |    $0.11 |     1.9 |
|   5 | codex     |        6 |   1 |       14 |   6 |   4 |       17.6 |    3.6 |    15.5% | $0.39 |    $0.13 |     1.7 |
|   6 | codex     |        7 |   0 |       14 |   3 |   7 |       14.5 |    0.5 |     4.3% | $0.38 |    $0.15 |     1.6 |
|   7 | carryover |        0 |   0 |       14 |   3 |   7 |       14.6 |    0.6 |     4.7% | $0.00 |    $0.15 |     0.0 |
|   8 | codex     |        5 |   5 |       19 |   8 |   7 |       23.0 |    4.0 |    15.6% | $0.54 |    $0.14 |     2.7 |
|   9 | codex     |        5 |   2 |       21 |   7 |  10 |       23.2 |    2.2 |    11.2% | $0.56 |    $0.15 |     2.8 |
|  10 | codex     |        4 |   2 |       23 |   9 |   8 |       27.6 |    4.6 |    15.0% | $0.50 |    $0.16 |     2.4 |
|  11 | codex     |        5 |   2 |       25 |  10 |   8 |       30.7 |    5.7 |    15.7% | $0.62 |    $0.17 |     2.8 |
|  12 | codex     |        6 |   0 |       25 |   8 |   9 |       28.3 |    3.3 |    10.9% | $0.66 |    $0.20 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over              | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| carryover         | Chao2     |         1 |        0 |          – |      – |        – |       – |
| codex             | Chao2     |         5 |       11 |       16.0 |    5.0 |    16.7% |       – |
| all sources       | Chao2     |        12 |       25 |       12.0 |    3.3 |    10.9% |       – |
| codex × carryover | Chapman   |         – |       25 |       25.0 |    0.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                           | where                                                                           | first | codex | carryover | severity |
|-----|--------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|------:|------:|----------:|----------|
| D1  | Hiding a page leaves its paper and caption visible                                               | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:114 (StoatEditor)            |     1 |     5 |         0 | medium   |
| D2  | The Start color slider reports blue when Start has a different fill                              | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:214 (StoatEditor)            |     1 |     5 |         0 | medium   |
| D3  | The grid field promises CSS units it cannot read                                                 | apps/guide-stoat/src/steps/23-containers/GridField.tsx:3 (SPACING_DISPLAY)      |     1 |     1 |         0 | low      |
| D4  | Canceling a Start color drag leaves its history entry open                                       | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:215 (StoatEditor)            |     1 |     2 |         0 | medium   |
| D5  | The sidebar can be resized narrower than its overview canvas                                     | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:271 (StoatEditor)            |     1 |     2 |         0 | medium   |
| D6  | The dispatch log can drop the input that switches canvases                                       | apps/guide-stoat/src/steps/23-containers/DispatchLog.tsx:79 (DispatchLog)       |     1 |     4 |         0 | medium   |
| D7  | Resizing through Overview bypasses the main canvas's minimum box size                            | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:268 (StoatEditor)            |     2 |     5 |         0 | medium   |
| D8  | The dispatch log collapses to zero height in a short window                                      | apps/guide-stoat/src/steps/23-containers/Stoat.css:93 (.stoat-dispatches)       |     2 |     2 |         0 | medium   |
| D9  | Canceling a Start color drag can replace the original gradient with blue instead of restoring it | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:214 (StoatEditor)            |     3 |     2 |         0 | medium   |
| D10 | Widening the sidebar can push its controls outside the editor frame                              | apps/guide-stoat/src/steps/23-containers/Stoat.css:56 (.stoat-side)             |     3 |     2 |         0 | medium   |
| D11 | Clicking an unavailable box in the selection list clears a valid selection                       | apps/guide-stoat/src/steps/23-containers/SelectionList.tsx:72 (SelectionList)   |     4 |     2 |         0 | medium   |
| D12 | The Start color slider remains actionable after Start is deleted                                 | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:211 (StoatEditor)            |     4 |     1 |         0 | low      |
| D13 | Dragging the color slider while Start is locked throws                                           | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:215 (StoatEditor)            |     4 |     2 |         0 | medium   |
| D14 | A drawn box's label loses centering when the box is resized                                      | apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx:48 (BoxInsert)           |     5 |     1 |         0 | medium   |
| D15 | Next Page navigates to hidden paper                                                              | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:157 (StoatEditor)            |     8 |     4 |         0 | medium   |
| D16 | Drawing on a locked page can commit a fully clipped box on another page                          | apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx:37 (BoxInsert)           |     8 |     2 |         0 | medium   |
| D17 | The Box tool inserts outside an entered group                                                    | apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx:37 (BoxInsert)           |     8 |     5 |         0 | medium   |
| D18 | The color slider announces the old color during a preview                                        | apps/guide-stoat/src/steps/23-containers/BoxColorSlider.tsx:31 (BoxColorSlider) |     8 |     4 |         0 | low      |
| D19 | At 100 percent the page caption overlays the ruler markings                                      | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:249 (StoatEditor)            |     8 |     1 |         0 | low      |
| D20 | The Box tool inserts invisible boxes when the Boxes layer is hidden                              | apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx:47 (BoxInsert)           |     9 |     1 |         0 | medium   |
| D21 | The last-operation panel covers the open keymap on narrow canvases                               | apps/guide-stoat/src/steps/23-containers/Stoat.css:172 (.stoat-last-operation)  |     9 |     1 |         0 | low      |
| D22 | Adding a fourth default page cuts off the overview's end pages                                   | apps/guide-stoat/src/steps/23-containers/Stoat.tsx:163 (StoatEditor)            |    10 |     1 |         0 | medium   |
| D23 | A long box label pushes its page name out of the Boxes list                                      | apps/guide-stoat/src/steps/23-containers/Stoat.css:188                          |    10 |     3 |         0 | low      |
| D24 | Drawing a box while the Boxes layer is locked throws on release                                  | apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx:45 (BoxInsert)           |    11 |     1 |         0 | medium   |
| D25 | The Start color slider resets the fill's opacity when it changes the color                       | apps/guide-stoat/src/steps/23-containers/BoxColorSlider.tsx:35 (BoxColorSlider) |    11 |     2 |         0 | medium   |
