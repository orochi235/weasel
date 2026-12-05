# symmetry: saturation

Repeated blind reviews of the area `symmetry` (11 files, 1441 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.74, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.64. `skulkr scour report symmetry` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.23 |    $0.11 |     0.1 |
|   2 | claude |        3 |   3 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $1.72 |    $0.39 |     4.7 |
|   3 | claude |        4 |   3 |        8 |   7 |   1 |       15.0 |    7.0 |    68.1% | $1.40 |    $0.42 |     4.4 |
|   4 | claude |        1 |   1 |        9 |   8 |   1 |       19.5 |   10.5 |    73.8% | $1.42 |    $0.53 |     5.2 |
|   5 | claude |        3 |   2 |       11 |   9 |   2 |       27.2 |   16.2 |    62.3% | $1.19 |    $0.54 |     4.2 |
|   6 | claude |        2 |   0 |       11 |   8 |   1 |       22.7 |   11.7 |    47.6% | $1.37 |    $0.67 |     4.2 |
|   7 | claude |        5 |   4 |       15 |  12 |   0 |       71.6 |   56.6 |    55.5% | $1.67 |    $0.60 |     7.2 |
|   8 | claude |        3 |   0 |       15 |  11 |   1 |       39.1 |   24.1 |    42.9% | $1.20 |    $0.68 |     4.7 |
|   9 | claude |        2 |   0 |       15 |   9 |   3 |       27.0 |   12.0 |    30.8% | $1.38 |    $0.77 |     6.1 |
|  10 | claude |        4 |   2 |       17 |   9 |   5 |       24.3 |    7.3 |    25.8% | $1.16 |    $0.75 |     4.2 |
|  11 | claude |        3 |   0 |       17 |   9 |   4 |       26.2 |    9.2 |    23.6% | $1.09 |    $0.81 |     4.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |        11 |       17 |       11.0 |   30.0 |    63.8% |       – |
| codex × claude | Chapman   |         – |       17 |       47.0 |   30.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                         | where                                                                                                                   | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Wallpaper lattice collapse test uses an absolute cell-area threshold, so a small but regular lattice is treated as collapsed and all copies are suppressed                                     | packages/symmetry/src/wallpaper.ts:55                                                                                   |     1 |     1 |      0 | medium   |
| D2  | Baking rounds a real authored scale below 1e-12 to zero, leaving a singular baked pose                                                                                                         | packages/symmetry/src/bake.ts:43 (carryPose)                                                                            |     1 |     1 |      0 | low      |
| D3  | Shift on a wallpaper row handle snaps the absolute direction, so a square or hexagonal row angle can't be set unless the step axis already sits on a 15° multiple                              | packages/symmetry/src/handleDrag.ts:36 (symmetryHandleChange)                                                           |     2 |     0 |      1 | low      |
| D4  | A repeat or wallpaper whose step lands on the center hides the center handle from every press                                                                                                  | packages/symmetry/src/guide.ts:200 (createSymmetryGuideLayer hitTest), packages/symmetry/src/guide.ts:66 (guideHandles) |     2 |     0 |      2 | low      |
| D5  | The guide recomputes the group's whole reach on every hit test and draw, even for kinds that never use it                                                                                      | packages/symmetry/src/controller.ts:160 (guide source current), packages/symmetry/src/frames.ts:53 (reachFrom)          |     2 |     0 |      5 | medium   |
| D6  | Symmetry copies ignore the rotation, mirror and scale in the group's world pose, so rotating the group or its container breaks the symmetry                                                    | packages/symmetry/src/group.ts:69 (symmetryCopies)                                                                      |     3 |     0 |      1 | medium   |
| D7  | A guide handle has no pointerDown/click binding for a modified press, so with Shift or another modifier held the handle doesn't take the press                                                 | packages/symmetry/src/controller.ts:170 (createSymmetry, contribution.bindings)                                         |     3 |     0 |      5 | medium   |
| D8  | DEFAULT_SYMMETRY.extent is handed out by reference, so changing a read spec's or new group's extent changes the default for every group                                                        | packages/symmetry/src/group.ts:51 (symmetrySpecOf), packages/symmetry/src/group.ts:104 (symmetryGroupSpec)              |     3 |     0 |      2 | low      |
| D9  | reachFrom multiplies the copy lists of nested symmetry groups, so a wallpaper nested in a wallpaper inside the active group builds about 16.8M affines on every guide draw and handle hit test | packages/symmetry/src/frames.ts:70 (reachFrom)                                                                          |     4 |     0 |      5 | medium   |
| D10 | Dragging the angle, step or row handle snaps the value to the pointer on the first move instead of keeping the offset from the press point                                                     | packages/symmetry/src/handleDrag.ts:31 (symmetryHandleChange)                                                           |     5 |     0 |      1 | medium   |
| D11 | With the snap hold modifier held, an angle drag goes to the press direction rather than keeping the group's angle                                                                              | packages/symmetry/src/handleDrag.ts:76 (createSymmetryHandleAction start, rotate session)                               |     5 |     0 |      2 | low      |
| D12 | Baking a symmetry group that holds a locked node throws instead of baking                                                                                                                      | packages/symmetry/src/bake.ts:94 (bakeInBatch), packages/symmetry/src/bake.ts:131 (copySubtree)                         |     7 |     0 |      1 | medium   |
| D13 | Dragging the center handle in a frame-composing scene throws when the group holds a locked child                                                                                               | packages/symmetry/src/frames.ts:28 (keepContentsPut), packages/symmetry/src/frames.ts:47 (restorer)                     |     7 |     0 |      1 | medium   |
| D14 | Bake drops a copied node's derivePath and id-list dependsOn, so derived nodes lose their geometry in the copies                                                                                | packages/symmetry/src/bake.ts:120 (copySubtree)                                                                         |     7 |     0 |      2 | medium   |
| D15 | A dense wallpaper lattice sorts up to a million points on every evaluation of its copies                                                                                                       | packages/symmetry/src/wallpaper.ts:94 (latticePoints)                                                                   |     7 |     0 |      3 | low      |
| D16 | A baked copy of a nested non-symmetry copier keeps its copiesFromPose, so it repeats in world directions without the outer copy's turn or mirror                                               | packages/symmetry/src/bake.ts:145 (copySubtree)                                                                         |    10 |     0 |      1 | low      |
| D17 | A baked copy of an empty derived group keeps the original's pose instead of the carried one                                                                                                    | packages/symmetry/src/bake.ts:127 (copySubtree)                                                                         |    10 |     0 |      1 | low      |
