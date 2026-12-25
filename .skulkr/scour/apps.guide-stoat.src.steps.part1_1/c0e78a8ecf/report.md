# apps.guide-stoat.src.steps.part1_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.part1_1` (18 files, 998 lines) at the frozen commit
`c0e78a8ecf`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.55, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.00). The next defect should cost about $0.14. `skulkr scour report apps.guide-stoat.src.steps.part1_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.19 |    $0.03 |     1.3 |
|   2 | codex  |        6 |   0 |        6 |   0 |   6 |        6.0 |    0.0 |     0.0% | $0.32 |    $0.09 |     1.3 |
|   3 | codex  |        5 |   1 |        7 |   1 |   0 |        7.0 |    0.0 |     0.0% | $0.34 |    $0.12 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        7 |        7.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |         3 |        7 |        3.0 |    0.0 |     0.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                        | where                                                          | first | codex | severity |
|-----|-------------------------------------------------------------------------------|----------------------------------------------------------------|------:|------:|----------|
| D1  | Move group and Turn group throw after the group is locked                     | apps/guide-stoat/src/steps/05-tree/Stoat.tsx:100 (StoatEditor) |     1 |     3 | medium   |
| D2  | A single Paint order solo gesture produces multiple undo entries              | apps/guide-stoat/src/steps/06-ops/TreePanel.tsx:41 (TreePanel) |     1 |     3 | medium   |
| D3  | Delete box stays available when its target is locked                          | apps/guide-stoat/src/steps/06-ops/Stoat.tsx:124 (StoatEditor)  |     1 |     3 | medium   |
| D4  | Recolor remains enabled when a visible box is locked                          | apps/guide-stoat/src/steps/06-ops/Stoat.tsx:125 (StoatEditor)  |     1 |     3 | medium   |
| D5  | Add box throws when the boxes layer is locked                                 | apps/guide-stoat/src/steps/06-ops/Stoat.tsx:123 (StoatEditor)  |     1 |     3 | medium   |
| D6  | The resize seam stops following the pointer when the sidebar runs out of room | apps/guide-stoat/src/steps/05-tree/Stoat.css:15 (.stoat-stage) |     1 |     3 | medium   |
| D7  | A shallow window can collapse the tree panel to zero height                   | apps/guide-stoat/src/steps/06-ops/Stoat.css:43 (.stoat-body)   |     3 |     1 | low      |
