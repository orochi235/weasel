# apps.guide-stoat.src.steps.part1_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.part1_2` (14 files, 974 lines) at the frozen commit
`c0e78a8ecf`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.22. `skulkr scour report apps.guide-stoat.src.steps.part1_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        8 |   8 |        8 |   8 |   0 |          – |      – |        – | $0.30 |    $0.04 |     1.9 |
|   2 | codex  |        4 |   1 |        9 |   3 |   6 |        9.4 |    0.4 |     4.0% | $0.35 |    $0.07 |     1.4 |
|   3 | codex  |        9 |   2 |       11 |   4 |   1 |       13.0 |    2.0 |    13.3% | $0.39 |    $0.09 |     1.8 |
|   4 | codex  |       12 |   3 |       14 |   5 |   2 |       18.7 |    4.7 |    11.0% | $0.43 |    $0.11 |     1.8 |
|   5 | codex  |        4 |   0 |       14 |   4 |   1 |       16.4 |    2.4 |     8.9% | $0.29 |    $0.13 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       16.4 |    2.4 |     8.9% |       – |
| all sources | Chao2     |         5 |       14 |        5.0 |    2.4 |     8.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                  | where                                                                        | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Canceling a color drag can replace Start's gradient with blue                           | apps/guide-stoat/src/steps/07-history/Stoat.tsx:141 (StoatEditor)            |     1 |     5 | medium   |
| D2  | A short viewport collapses the sidebar's scrollable area                                | apps/guide-stoat/src/steps/07-history/Stoat.css:43 (.stoat-body)             |     1 |     1 | medium   |
| D3  | Add box throws when the boxes layer is locked                                           | apps/guide-stoat/src/steps/06-ops/edits.ts:32 (addBox)                       |     1 |     4 | medium   |
| D4  | Move group and Turn group throw on a locked group                                       | apps/guide-stoat/src/steps/07-history/Stoat.tsx:108 (StoatEditor)            |     1 |     4 | medium   |
| D5  | The color slider accepts edits on locked Start                                          | apps/guide-stoat/src/steps/07-history/edits.ts:75 (setBoxColor)              |     1 |     4 | medium   |
| D6  | Ungroup throws when a selected group has a locked member                                | apps/guide-stoat/src/steps/08-selection/Stoat.tsx:141 (StoatEditor)          |     1 |     4 | medium   |
| D7  | Delete box stays enabled when a locked label prevents removing its box                  | apps/guide-stoat/src/steps/07-history/Stoat.tsx:128 (StoatEditor)            |     1 |     3 | medium   |
| D8  | Recolor stays enabled when a locked box prevents the rotation                           | apps/guide-stoat/src/steps/07-history/edits.ts:57 (recolor)                  |     1 |     4 | medium   |
| D9  | The selection chapter's color slider reports blue when the box's fill is a gradient     | apps/guide-stoat/src/steps/08-selection/Stoat.tsx:151 (StoatEditor)          |     2 |     1 | medium   |
| D10 | Grouping can make Delete box remove an older box and leave an occupied slot for Add box | apps/guide-stoat/src/steps/08-selection/Stoat.tsx:137 (StoatEditor)          |     3 |     3 | medium   |
| D11 | Resizing the sidebar stops moving its divider once the two panes fill the frame         | apps/guide-stoat/src/steps/07-history/Stoat.css:13 (.stoat-stage)            |     3 |     3 | medium   |
| D12 | The history chapter's color slider announces blue after Recolor gives Start a gradient  | apps/guide-stoat/src/steps/07-history/Stoat.tsx:140 (StoatEditor)            |     4 |     2 | medium   |
| D13 | Step 6's deleteBox attempts to delete a locked box subtree                              | apps/guide-stoat/src/steps/06-ops/edits.ts:51 (deleteBox)                    |     4 |     1 | medium   |
| D14 | Activating a hidden or locked Boxes row clears an unrelated selection                   | apps/guide-stoat/src/steps/08-selection/SelectionList.tsx:41 (SelectionList) |     4 |     1 | medium   |
