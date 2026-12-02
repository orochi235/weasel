# geom.constraints: saturation

Repeated blind reviews of the area `geom.constraints` (10 files, 1448 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.18, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (19.8%). The next defect should cost about $1.37. `skulkr scour report geom.constraints` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.17 |    $0.06 |     0.1 |
|   2 | claude |        2 |   2 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $1.18 |    $0.27 |     2.9 |
|   3 | claude |        4 |   2 |        7 |   5 |   2 |       11.2 |    4.2 |    39.7% | $0.86 |    $0.32 |     3.4 |
|   4 | claude |        3 |   1 |        8 |   5 |   2 |       12.7 |    4.7 |    32.9% | $0.79 |    $0.38 |     2.7 |
|   5 | claude |        3 |   0 |        8 |   5 |   0 |       16.0 |    8.0 |    29.6% | $0.75 |    $0.47 |     2.8 |
|   6 | claude |        3 |   0 |        8 |   5 |   0 |       16.3 |    8.3 |    25.3% | $0.93 |    $0.59 |     3.7 |
|   7 | claude |        6 |   4 |       12 |   8 |   1 |       24.0 |   12.0 |    30.7% | $1.07 |    $0.48 |     4.5 |
|   8 | claude |        5 |   1 |       13 |   7 |   3 |       20.1 |    7.1 |    20.8% | $1.07 |    $0.52 |     4.1 |
|   9 | claude |        3 |   0 |       13 |   7 |   2 |       23.9 |   10.9 |    19.8% | $0.90 |    $0.59 |     3.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        3 |          – |      – |        – |       – |
| claude         | Chao2     |         8 |       12 |       21.2 |    9.2 |    22.4% |       – |
| all sources    | Chao2     |         9 |       13 |       23.9 |   10.9 |    19.8% |       – |
| codex × claude | Chapman   |         – |       13 |       16.3 |    3.3 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                 | where                                                                                                                                           | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A solve can report converged: true with empty unsatisfied when the residual exceeds the caller's tolerance, because the return check uses max(tolerance, 0.001)        | packages/geom/src/constraints/solve.ts:275                                                                                                      |     1 |     1 |      0 | medium   |
| D2  | A one-shot skip iterable is consumed while building the system, so the final convergence check sees it exhausted and reports skipped constraints as unsatisfied        | packages/geom/src/constraints/solve.ts:267                                                                                                      |     1 |     1 |      7 | medium   |
| D3  | A non-finite (NaN) residual from overflowing coordinate subtraction is accepted by unsatisfiedConstraints, which returns no defects for a violated constraint          | packages/geom/src/constraints/check.ts:105 (unsatisfiedConstraints)                                                                             |     1 |     1 |      1 | low      |
| D4  | The solver judges its result against a fixed tolerance rather than the caller's, so a solve given a looser tolerance always reports non-convergence                    | packages/geom/src/constraints/solve.ts:262 (solveWith)                                                                                          |     2 |     0 |      7 | medium   |
| D5  | Constraints solved far from the origin lose precision in the Float32 path round-trip, exceed CONSTRAINT_TOLERANCE, read as broken, and are skipped by every later edit | packages/geom/src/constraints/pathsEdit.ts:162 (constrainPathsEdit, `broken`); packages/geom/src/constraints/check.ts:11 (CONSTRAINT_TOLERANCE) |     2 |     0 |      4 | medium   |
| D6  | A constraint naming an anchor its path lacks is silently dropped from the output instead of being reported                                                             | packages/geom/src/constraints/pathsEdit.ts:137 (constrainPathsEdit)                                                                             |     3 |     0 |      1 | low      |
| D7  | An untouched path's anchor is no longer held when its already-broken onPath constraint is skipped                                                                      | packages/geom/src/constraints/pathsEdit.ts:177 (constrainPathsEdit, `sliding`)                                                                  |     3 |     0 |      2 | low      |
| D8  | withAnchorPoints treats float round-off in the handle round trip as a move, so an untouched path comes back as a new object                                            | packages/geom/src/constraints/pathConstraints.ts:27 (moved / samePoint, used by withAnchorPoints)                                               |     4 |     0 |      1 | medium   |
| D9  | A NaN max residual fails the solve loop's convergence comparison and ends the whole solve silently                                                                     | packages/geom/src/constraints/solve.ts:118, :245 (maxAbs, solveWith loop)                                                                       |     7 |     0 |      1 | low      |
| D10 | The collapse check exempts only directly joined coincident pairs, so a chain of coincident constraints makes a valid solve report failure                              | packages/geom/src/constraints/check.ts:43-46 (collapsedBy)                                                                                      |     7 |     0 |      1 | low      |
| D11 | conflictingConstraints can return [] for a constraint set that does not solve                                                                                          | packages/geom/src/constraints/conflicts.ts:65-73 (conflictingConstraints)                                                                       |     7 |     0 |      1 | low      |
| D12 | handlesMoved scales its rounding tolerance with the handle offset rather than the coordinate, so far from the origin a translated anchor's handles count as edited     | packages/geom/src/constraints/pathsEdit.ts:78-79 (handlesMoved)                                                                                 |     7 |     0 |      3 | low      |
| D13 | A constraint that cannot apply makes the held-still pass fail, so held anchors always give way                                                                         | packages/geom/src/constraints/solve.ts:235 (solveConstraints), packages/geom/src/constraints/solve.ts:274 (solveWith)                           |     8 |     0 |      1 | low      |
