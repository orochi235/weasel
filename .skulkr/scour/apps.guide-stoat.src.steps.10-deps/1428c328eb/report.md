# apps.guide-stoat.src.steps.10-deps: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.10-deps` (12 files, 789 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.09. `skulkr scour report apps.guide-stoat.src.steps.10-deps` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       11 |  11 |       11 |  11 |   0 |          – |      – |        – | $0.23 |    $0.02 |     1.6 |
|   2 | codex  |        9 |   2 |       13 |   5 |   8 |       13.8 |    0.8 |     5.7% | $0.44 |    $0.05 |     1.4 |
|   3 | codex  |        8 |   1 |       14 |   5 |   3 |       16.8 |    2.8 |    10.8% | $0.43 |    $0.08 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       14 |       16.8 |    2.8 |    10.8% |       – |
| all sources | Chao2     |         3 |       14 |        3.0 |    2.8 |    10.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                    | where                                                                        | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Adding a box after deleting an earlier one overlaps the surviving box                                     | apps/guide-stoat/src/steps/10-deps/edits.ts:30 (addBox)                      |     1 |     3 | medium   |
| D2  | Duplicates consume the Add box row's capacity                                                             | apps/guide-stoat/src/steps/10-deps/edits.ts:24 (addedBoxesOf)                |     1 |     3 | medium   |
| D3  | The Start color slider reports blue for a gradient or a custom paint                                      | apps/guide-stoat/src/steps/10-deps/Stoat.tsx:168 (StoatEditor)               |     1 |     3 | medium   |
| D4  | The Start color slider stays enabled after Start is deleted                                               | apps/guide-stoat/src/steps/10-deps/Stoat.tsx:165 (StoatEditor)               |     1 |     2 | medium   |
| D5  | Add box throws when the boxes layer is locked                                                             | apps/guide-stoat/src/steps/10-deps/Stoat.tsx:114 (StoatEditor)               |     1 |     2 | medium   |
| D6  | Move group and Turn group throw on a locked group                                                         | apps/guide-stoat/src/steps/10-deps/commands.ts:32 (commandsOf)               |     1 |     3 | medium   |
| D7  | Recolor tries to write locked boxes                                                                       | apps/guide-stoat/src/steps/10-deps/edits.ts:47 (recolor)                     |     1 |     3 | medium   |
| D8  | The Start color slider throws on a locked target                                                          | apps/guide-stoat/src/steps/10-deps/Stoat.tsx:169 (StoatEditor)               |     1 |     3 | medium   |
| D9  | Paint accepts locked boxes supplied by the documented operands override                                   | apps/guide-stoat/src/steps/10-deps/paint.ts:27 (boxesIn)                     |     1 |     1 | medium   |
| D10 | One Alt-click in Paint order creates multiple undo steps                                                  | apps/guide-stoat/src/steps/10-deps/TreePanel.tsx:42 (TreePanel)              |     1 |     1 | medium   |
| D11 | Widening the sidebar pushes its controls out of the guide frame                                           | apps/guide-stoat/src/steps/10-deps/Stoat.css:57 (.stoat-side)                |     1 |     1 | low      |
| D12 | The fifth level of nested boxes loses its indentation in the selection list                               | apps/guide-stoat/src/steps/10-deps/Stoat.css:77 (selection-list depth rules) |     2 |     2 | low      |
| D13 | Pressing Escape during a Start color slider drag leaves the dragged color applied instead of reverting it | apps/guide-stoat/src/steps/10-deps/Stoat.tsx:169 (StoatEditor)               |     2 |     1 | medium   |
| D14 | The history baseline is presented as the beginning even after old edits expire                            | apps/guide-stoat/src/steps/10-deps/HistoryPanel.tsx:18 (HistoryPanel)        |     3 |     1 | low      |
