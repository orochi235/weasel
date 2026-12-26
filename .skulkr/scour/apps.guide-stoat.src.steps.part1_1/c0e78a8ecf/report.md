# apps.guide-stoat.src.steps.part1_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.part1_1` (14 files, 998 lines) at the frozen commit
`c0e78a8ecf`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.49, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.49. `skulkr scour report apps.guide-stoat.src.steps.part1_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.19 |    $0.03 |     1.3 |
|   2 | codex  |        6 |   0 |        6 |   0 |   6 |        6.0 |    0.0 |     0.0% | $0.32 |    $0.09 |     1.3 |
|   3 | codex  |        5 |   1 |        7 |   1 |   0 |        7.0 |    0.0 |     0.0% | $0.34 |    $0.12 |     1.3 |
|   4 | codex  |        3 |   3 |       10 |   4 |   0 |       14.5 |    4.5 |    14.9% | $0.43 |    $0.13 |     1.9 |
|   5 | codex  |        2 |   0 |       10 |   2 |   2 |       10.8 |    0.8 |     5.6% | $0.44 |    $0.17 |     2.0 |
|   6 | codex  |        5 |   2 |       12 |   3 |   1 |       13.3 |    1.3 |     9.1% | $0.48 |    $0.18 |     2.0 |
|   7 | codex  |        2 |   0 |       12 |   3 |   1 |       13.3 |    1.3 |     8.7% | $0.52 |    $0.23 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        5 |        5.4 |    0.4 |    12.5% |       – |
| all sources | Chao2     |         7 |       12 |        7.0 |    1.3 |     8.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                   | where                                                                                                                         | first | codex | severity |
|-----|------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Move group and Turn group throw after the group is locked                                | apps/guide-stoat/src/steps/05-tree/Stoat.tsx:100 (StoatEditor)                                                                |     1 |     3 | medium   |
| D2  | A single Paint order solo gesture produces multiple undo entries                         | apps/guide-stoat/src/steps/06-ops/TreePanel.tsx:41 (TreePanel)                                                                |     1 |     3 | medium   |
| D3  | Delete box stays available when its target is locked                                     | apps/guide-stoat/src/steps/06-ops/Stoat.tsx:124 (StoatEditor)                                                                 |     1 |     3 | medium   |
| D4  | Recolor remains enabled when a visible box is locked                                     | apps/guide-stoat/src/steps/06-ops/Stoat.tsx:125 (StoatEditor)                                                                 |     1 |     3 | medium   |
| D5  | Add box throws when the boxes layer is locked                                            | apps/guide-stoat/src/steps/06-ops/Stoat.tsx:123 (StoatEditor)                                                                 |     1 |     3 | medium   |
| D6  | The resize seam stops following the pointer when the sidebar runs out of room            | apps/guide-stoat/src/steps/05-tree/Stoat.css:15 (.stoat-stage)                                                                |     1 |     3 | medium   |
| D7  | A shallow window can collapse the tree panel to zero height                              | apps/guide-stoat/src/steps/06-ops/Stoat.css:43 (.stoat-body)                                                                  |     3 |     1 | low      |
| D8  | The minimum sidebar width makes the layout overflow ordinary narrow frames               | apps/guide-stoat/src/steps/05-tree/Stoat.tsx:48 (sideMaxIn); apps/guide-stoat/src/steps/06-ops/Stoat.tsx:50 (sideMaxIn)       |     4 |     2 | medium   |
| D9  | Canceling a sidebar drag can permanently discard the width set before the frame narrowed | apps/guide-stoat/src/steps/05-tree/Stoat.tsx:146 (StoatEditor); apps/guide-stoat/src/steps/06-ops/Stoat.tsx:144 (StoatEditor) |     4 |     4 | low      |
| D10 | Soloing a child on a higher layer can hide the child itself                              | apps/guide-stoat/src/steps/05-tree/TreePanel.tsx:26 (layerRow); apps/guide-stoat/src/steps/06-ops/TreePanel.tsx:26 (layerRow) |     4 |     4 | medium   |
| D11 | Zooming out and back in shifts the page away from its original position                  | apps/guide-stoat/src/steps/03-view/Stoat.tsx:39 (Stoat)                                                                       |     6 |     1 | low      |
| D12 | Move group can strand both boxes outside the reachable view                              | apps/guide-stoat/src/steps/05-tree/Stoat.tsx:107 (moveGroup)                                                                  |     6 |     1 | low      |
