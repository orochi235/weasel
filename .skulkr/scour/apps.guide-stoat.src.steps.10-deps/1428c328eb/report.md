# apps.guide-stoat.src.steps.10-deps: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.10-deps` (12 files, 789 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.34, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.34. `skulkr scour report apps.guide-stoat.src.steps.10-deps` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       11 |  11 |       11 |  11 |   0 |          – |      – |        – | $0.23 |    $0.02 |     1.6 |
|   2 | codex  |        9 |   2 |       13 |   5 |   8 |       13.8 |    0.8 |     5.7% | $0.44 |    $0.05 |     1.4 |
|   3 | codex  |        8 |   1 |       14 |   5 |   3 |       16.8 |    2.8 |    10.8% | $0.43 |    $0.08 |     1.4 |
|   4 | codex  |        5 |   5 |       19 |  10 |   3 |       31.5 |   12.5 |    24.5% | $0.42 |    $0.08 |     1.6 |
|   5 | codex  |        4 |   3 |       22 |  12 |   4 |       36.4 |   14.4 |    27.1% | $0.38 |    $0.09 |     1.5 |
|   6 | codex  |        4 |   1 |       23 |  11 |   5 |       33.1 |   10.1 |    22.2% | $0.41 |    $0.10 |     1.6 |
|   7 | codex  |        3 |   1 |       24 |  11 |   6 |       32.6 |    8.6 |    20.7% | $0.52 |    $0.12 |     2.1 |
|   8 | codex  |        3 |   1 |       25 |  11 |   7 |       32.6 |    7.6 |    19.4% | $0.33 |    $0.13 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       14.6 |    3.6 |    23.7% |       – |
| all sources | Chao2     |         8 |       25 |        8.0 |    7.6 |    19.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                           | where                                                                        | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Adding a box after deleting an earlier one overlaps the surviving box                                            | apps/guide-stoat/src/steps/10-deps/edits.ts:30 (addBox)                      |     1 |     3 | medium   |
| D2  | Duplicates consume the Add box row's capacity                                                                    | apps/guide-stoat/src/steps/10-deps/edits.ts:24 (addedBoxesOf)                |     1 |     3 | medium   |
| D3  | The Start color slider reports blue for a gradient or a custom paint                                             | apps/guide-stoat/src/steps/10-deps/Stoat.tsx:168 (StoatEditor)               |     1 |     3 | medium   |
| D4  | The Start color slider stays enabled after Start is deleted                                                      | apps/guide-stoat/src/steps/10-deps/Stoat.tsx:165 (StoatEditor)               |     1 |     2 | medium   |
| D5  | Add box throws when the boxes layer is locked                                                                    | apps/guide-stoat/src/steps/10-deps/Stoat.tsx:114 (StoatEditor)               |     1 |     2 | medium   |
| D6  | Move group and Turn group throw on a locked group                                                                | apps/guide-stoat/src/steps/10-deps/commands.ts:32 (commandsOf)               |     1 |     3 | medium   |
| D7  | Recolor tries to write locked boxes                                                                              | apps/guide-stoat/src/steps/10-deps/edits.ts:47 (recolor)                     |     1 |     3 | medium   |
| D8  | The Start color slider throws on a locked target                                                                 | apps/guide-stoat/src/steps/10-deps/Stoat.tsx:169 (StoatEditor)               |     1 |     3 | medium   |
| D9  | Paint accepts locked boxes supplied by the documented operands override                                          | apps/guide-stoat/src/steps/10-deps/paint.ts:27 (boxesIn)                     |     1 |     1 | medium   |
| D10 | One Alt-click in Paint order creates multiple undo steps                                                         | apps/guide-stoat/src/steps/10-deps/TreePanel.tsx:42 (TreePanel)              |     1 |     1 | medium   |
| D11 | Widening the sidebar pushes its controls out of the guide frame                                                  | apps/guide-stoat/src/steps/10-deps/Stoat.css:57 (.stoat-side)                |     1 |     1 | low      |
| D12 | The fifth level of nested boxes loses its indentation in the selection list                                      | apps/guide-stoat/src/steps/10-deps/Stoat.css:77 (selection-list depth rules) |     2 |     2 | low      |
| D13 | Pressing Escape during a Start color slider drag leaves the dragged color applied instead of reverting it        | apps/guide-stoat/src/steps/10-deps/Stoat.tsx:169 (StoatEditor)               |     2 |     1 | medium   |
| D14 | The history baseline is presented as the beginning even after old edits expire                                   | apps/guide-stoat/src/steps/10-deps/HistoryPanel.tsx:18 (HistoryPanel)        |     3 |     1 | low      |
| D15 | The history list offers jumps that it silently refuses during a color edit                                       | apps/guide-stoat/src/steps/10-deps/HistoryPanel.tsx:23 (HistoryPanel)        |     4 |     2 | low      |
| D16 | Activating a hidden or locked box in the selection list clears the current selection                             | apps/guide-stoat/src/steps/10-deps/SelectionList.tsx:40 (SelectionList)      |     4 |     2 | medium   |
| D17 | The color slider can cancel an unrelated Paint command                                                           | apps/guide-stoat/src/steps/10-deps/Stoat.tsx:174 (StartColor)                |     4 |     5 | medium   |
| D18 | The color slider changes its value scale during a drag                                                           | apps/guide-stoat/src/steps/10-deps/Stoat.tsx:190 (StartColor)                |     4 |     2 | medium   |
| D19 | The sidebar seam moves against the pointer in RTL                                                                | apps/guide-stoat/src/steps/10-deps/Stoat.tsx:244 (StoatBody)                 |     4 |     2 | medium   |
| D20 | The sidebar can consume the entire canvas viewport                                                               | apps/guide-stoat/src/steps/10-deps/Stoat.tsx:219 (StoatBody)                 |     5 |     1 | medium   |
| D21 | Zoomed-in boxes can be unreachable because the canvas has no pan bindings                                        | apps/guide-stoat/src/steps/10-deps/Stoat.tsx:54 (FEATURES)                   |     5 |     1 | medium   |
| D22 | The guide's Paint toolbar snippet has an unclosed Bar.Group                                                      | apps/guide-stoat/src/steps/10-deps/Stoat.tsx:160 (StoatEditor)               |     5 |     1 | low      |
| D23 | Painting boxes with the color they already have still adds a history entry, so no-op paints consume undo history | apps/guide-stoat/src/steps/10-deps/paint.ts:54 (paintAction)                 |     6 |     1 | low      |
| D24 | Panning the caption past the canvas creates scrollable space beyond the drawing                                  | apps/guide-stoat/src/steps/10-deps/Stoat.css:29 (.stoat-stage)               |     7 |     1 | low      |
| D25 | Fit page leaves part of the page offscreen in narrow embeds                                                      | apps/guide-stoat/src/steps/10-deps/commands.ts:53 (commandsOf)               |     8 |     1 | medium   |
