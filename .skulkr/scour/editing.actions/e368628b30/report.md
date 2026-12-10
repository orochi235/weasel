# editing.actions: saturation

Repeated blind reviews of the area `editing.actions` (35 files, 3358 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.29. `skulkr scour report editing.actions` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.1 |
|   2 | claude |        3 |   3 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $1.32 |    $0.30 |     1.8 |
|   3 | claude |        4 |   2 |        7 |   5 |   2 |       11.2 |    4.2 |    39.7% | $0.88 |    $0.34 |     3.0 |
|   4 | claude |        3 |   2 |        9 |   7 |   1 |       16.9 |    7.9 |    53.3% | $0.79 |    $0.35 |     2.4 |
|   5 | claude |        1 |   1 |       10 |   8 |   1 |       21.2 |   11.2 |    57.9% | $0.79 |    $0.39 |     2.7 |
|   6 | claude |        4 |   3 |       13 |  10 |   2 |       33.8 |   20.8 |    54.5% | $0.79 |    $0.36 |     2.4 |
|   7 | claude |        0 |   0 |       13 |  10 |   2 |       34.4 |   21.4 |    55.1% | $0.83 |    $0.43 |     3.1 |
|   8 | claude |        2 |   0 |       13 |   9 |   3 |       24.8 |   11.8 |    43.2% | $0.86 |    $0.49 |     2.6 |
|   9 | claude |        4 |   3 |       16 |  11 |   4 |       29.4 |   13.4 |    43.8% | $1.10 |    $0.47 |     2.8 |
|  10 | claude |        2 |   1 |       17 |  12 |   4 |       33.2 |   16.2 |    44.7% | $0.85 |    $0.49 |     2.4 |
|  11 | claude |        3 |   0 |       17 |  11 |   3 |       35.3 |   18.3 |    37.3% | $0.82 |    $0.54 |     2.6 |
|  12 | claude |        7 |   0 |       17 |   9 |   3 |       29.4 |   12.4 |    24.2% | $0.95 |    $0.60 |     2.7 |
|  13 | claude |        2 |   0 |       17 |   9 |   3 |       29.5 |   12.5 |    23.0% | $0.75 |    $0.64 |     2.3 |
|  14 | claude |        2 |   0 |       17 |   9 |   3 |       29.5 |   12.5 |    22.0% | $0.75 |    $0.68 |     2.2 |
|  15 | claude |        1 |   0 |       17 |   9 |   3 |       29.6 |   12.6 |    21.5% | $0.81 |    $0.73 |     2.4 |
|  16 | claude |        2 |   1 |       18 |  10 |   2 |       41.4 |   23.4 |    23.2% | $1.00 |    $0.75 |     3.1 |
|  17 | claude |        7 |   3 |       21 |  13 |   2 |       60.8 |   39.8 |    26.0% | $0.89 |    $0.68 |     2.8 |
|  18 | claude |        2 |   1 |       22 |  13 |   3 |       48.6 |   26.6 |    24.8% | $0.77 |    $0.69 |     2.4 |
|  19 | claude |        5 |   1 |       23 |  14 |   3 |       53.9 |   30.9 |    24.4% | $1.26 |    $0.71 |     3.6 |
|  20 | claude |        2 |   0 |       23 |  14 |   2 |       69.5 |   46.5 |    23.8% | $1.07 |    $0.76 |     2.5 |
|  21 | claude |        3 |   1 |       24 |  15 |   2 |       77.6 |   53.6 |    24.3% | $0.81 |    $0.76 |     2.3 |
|  22 | claude |        4 |   0 |       24 |  15 |   2 |       77.7 |   53.7 |    22.8% | $1.03 |    $0.80 |     2.7 |
|  23 | claude |        3 |   1 |       25 |  15 |   3 |       60.9 |   35.9 |    21.7% | $0.94 |    $0.81 |     2.9 |
|  24 | claude |        4 |   0 |       25 |  15 |   2 |       78.9 |   53.9 |    20.6% | $0.90 |    $0.84 |     2.4 |
|  25 | claude |        2 |   0 |       25 |  15 |   2 |       79.0 |   54.0 |    20.0% | $0.74 |    $0.87 |     2.5 |
|  26 | claude |        3 |   0 |       25 |  14 |   3 |       56.4 |   31.4 |    17.9% | $0.70 |    $0.90 |     2.2 |
|  27 | codex  |        1 |   1 |       26 |  15 |   3 |       62.1 |   36.1 |    18.9% | $0.15 |    $0.87 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        1 |          – |      – |        – |       – |
| all sources    | Chao2     |        27 |       26 |       27.0 |   69.0 |    72.6% |       – |
| codex × claude | Chapman   |         – |       26 |       95.0 |   69.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                  | where                                                                                                                                                               | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Cut commits the deletion with no check that the copy succeeded, losing the selection when snapshotSelection is missing or copy returns no items         | packages/editing/src/actions/clipboard/action.ts:60 (cut)                                                                                                           |     1 |     1 |      0 | medium   |
| D2  | Marquee finalization tests the rectangle from the last move sample, ignoring the onEnd world point, so objects covered only at release are omitted      | packages/editing/src/actions/select/areaSelect.ts:90                                                                                                                |     1 |     1 |      0 | low      |
| D3  | Make Boolean Group reads the raw operands, page structure included, while its enabled gate counts content without that structure                        | packages/editing/src/actions/pathfinder/booleanGroupAction.ts:89 (makeBooleanGroupAction run / enabled)                                                             |     2 |     0 |     11 | medium   |
| D4  | selectFromLasso aborts the whole lasso when the adapter has no getSelection, where its contract says it should fall through                             | packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:56 (selectFromLasso onEnd)                                                                    |     2 |     0 |     12 | low      |
| D5  | Clone behaviors receive draggedIds that need not be keys of origin/current                                                                              | packages/editing/src/actions/clone/behaviors.ts:36 (startCloneBehaviors)                                                                                            |     2 |     0 |      2 | medium   |
| D6  | Cut ignores a host's createDeleteAction({ commit }) override and always deletes through commitDeleteToScene                                             | packages/editing/src/actions/clipboard/action.ts:59 (clipboardCutAction.invoker.run)                                                                                |     3 |     0 |      2 | medium   |
| D7  | The lasso polygon drops the release point when it lies within vertex spacing of the last vertex                                                         | packages/editing/src/actions/lassoSelect/action.ts:152 (onMove / endLasso)                                                                                          |     3 |     0 |      3 | low      |
| D8  | A clone whose behavior answers an empty batch is reported as committed and its recorded transform is dropped                                            | packages/editing/src/actions/clone/action.ts:149 (commitClone)                                                                                                      |     4 |     0 |      6 | low      |
| D9  | A clone committed through the consumer applyOps hook always counts as committed, whatever the hook did                                                  | packages/editing/src/actions/clone/action.ts:141 (commitClone, apply)                                                                                               |     4 |     0 |      1 | low      |
| D10 | A lasso drag that reports only one move is judged a click by isTinyLasso and clears the selection instead of lasso-selecting                            | packages/editing/src/actions/lassoSelect/action.ts:195 (endLasso); packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:20 (isTinyLasso)           |     5 |     0 |      2 | low      |
| D11 | Alt-drag clone passes the operands to copyOps without withoutPageStructure, so it copies page structure                                                 | packages/editing/src/actions/clone/action.ts:200 (cloneAction.start)                                                                                                |     6 |     0 |      7 | medium   |
| D12 | reorderSelection and reorderPlan don't drop page structure, so a reorder moves pages                                                                    | packages/editing/src/actions/reorder/reorder.ts:33 (reorderSelection), :52 (reorderPlan)                                                                            |     6 |     0 |     11 | medium   |
| D13 | A rotate behavior that returns only pose turns the selection to angle 0 when the descriptor has no getRotation                                          | packages/editing/src/actions/rotate/frame.ts:71 (shapeDelta)                                                                                                        |     6 |     0 |      3 | low      |
| D14 | Clone and rotate hand behaviors world-space origin poses alongside frames, which treats them as stored poses                                            | packages/editing/src/actions/clone/behaviors.ts:39 (startCloneBehaviors); packages/editing/src/actions/rotate/session.ts:111 (buildGestureContext)                  |     9 |     0 |      1 | medium   |
| D15 | Pathfinder actions stay enabled when an operand is locked                                                                                               | packages/editing/src/actions/pathfinder/action.tsx:84 (makePathfinderAction enabled)                                                                                |     9 |     0 |      4 | medium   |
| D16 | makeBooleanGroupAction.enabled mints a new node id on every poll by building the ops                                                                    | packages/editing/src/actions/pathfinder/booleanGroupAction.ts:57 (booleanGroupOps, via enabled at :103)                                                             |     9 |     0 |      1 | low      |
| D17 | A lone rotated node turns about its pose center while the pointer angle, snap pivot and cursor use its drawn-box center                                 | packages/editing/src/actions/rotate/session.ts:181 (captureTurn)                                                                                                    |    10 |     0 |      1 | low      |
| D18 | Flip's data-geometry mirror is probed with a unit step, so nodes far from the origin lose precision and are then dropped                                | packages/editing/src/actions/flip/action.ts:37 (localMirror)                                                                                                        |    16 |     0 |      1 | low      |
| D19 | A Shift-click lasso reports committed through the selectFromLasso behavior path but not committed through the default endLasso path                     | packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts:63 (selectFromLasso.onEnd); packages/editing/src/actions/lassoSelect/action.ts:199 (endLasso) |    17 |     0 |      1 | low      |
| D20 | Clone records its Transform Again offset in the edited plane, but a repeated duplicate applies it in world space                                        | packages/editing/src/actions/clone/action.ts:136 (placedOffset), :264 (onEnd recordTransform)                                                                       |    17 |     0 |      1 | low      |
| D21 | Cut copies page structure to the clipboard but does not delete it, so the clipboard holds what the cut left behind                                      | packages/editing/src/actions/clipboard/action.ts:58 (clipboardCutAction.run)                                                                                        |    17 |     0 |      1 | low      |
| D22 | Copy and Cut report enabled when no clipboard dep is wired, then do nothing when invoked                                                                | packages/editing/src/actions/clipboard/action.ts:34 (clipboardCopyAction.enabled), :62 (clipboardCutAction.enabled)                                                 |    18 |     0 |      1 | low      |
| D23 | Transform Again's duplicate replay checks enablement on content without page structure but copies the unfiltered selection, so it copies page structure | packages/editing/src/actions/transformAgain/action.ts:33 (replay)                                                                                                   |    19 |     0 |      1 | low      |
| D24 | Pathfinder enabled answers true in cases where run would change nothing                                                                                 | packages/editing/src/actions/pathfinder/action.tsx:86 (makePathfinderAction enabled)                                                                                |    21 |     0 |      1 | low      |
| D25 | Flip's ops builder dedupes members with Array.includes, which is quadratic in selection size, and enabled runs it on every poll                         | packages/editing/src/actions/flip/action.ts:90 (flipOps)                                                                                                            |    23 |     0 |      1 | low      |
| D26 | Equal-gap distribution of overlapping boxes computes a negative gap that reorders them, so repeat invocations keep moving different boxes               | packages/editing/src/actions/distribute/plan.ts:47                                                                                                                  |    27 |     1 |      0 | medium   |
