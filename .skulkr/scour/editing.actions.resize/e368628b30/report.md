# editing.actions.resize: saturation

Repeated blind reviews of the area `editing.actions.resize` (14 files, 1088 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.22, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.29. `skulkr scour report editing.actions.resize` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.1 |
|   2 | claude |        6 |   6 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.97 |    $0.14 |     2.1 |
|   3 | claude |        3 |   1 |        9 |   7 |   2 |       17.2 |    8.2 |    49.5% | $0.79 |    $0.21 |     2.8 |
|   4 | claude |        4 |   0 |        9 |   4 |   4 |       10.5 |    1.5 |    16.0% | $0.55 |    $0.28 |     1.8 |
|   5 | claude |        5 |   1 |       10 |   5 |   1 |       14.0 |    4.0 |    22.7% | $0.68 |    $0.32 |     2.3 |
|   6 | claude |        3 |   0 |       10 |   5 |   0 |       18.3 |    8.3 |    19.8% | $0.58 |    $0.37 |     1.9 |
|   7 | claude |        2 |   0 |       10 |   4 |   1 |       12.6 |    2.6 |    14.8% | $0.71 |    $0.44 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |         7 |       10 |        7.0 |    2.6 |    14.8% |       – |
| codex × claude | Chapman   |         – |       10 |       26.0 |   16.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                   | where                                                                                                                               | first | codex | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Resize onEnd ignores the release event and commits the preceding preview frame, so a release at a new point without an intervening move commits stale geometry and records a stale Transform Again scale | packages/editing/src/actions/resize/action.ts:61 (onEnd)                                                                            |     1 |     1 |      0 | low      |
| D2  | A custom resize commit that throws is still reported to the lifecycle as successful, because committed is set from preview count before the callback and finally passes true to closeRun                 | packages/editing/src/actions/resize/action.ts:65 (onEnd)                                                                            |     1 |     1 |      0 | low      |
| D3  | A clampMinSize policy constraint breaks the Shift aspect lock                                                                                                                                            | packages/editing/src/actions/resize/behaviors/clampMinSize.ts:86 (clampMinSize.onMove)                                              |     2 |     0 |      3 | medium   |
| D4  | A selected frame plus a selected descendant gets the descendant transformed twice                                                                                                                        | packages/editing/src/actions/resize/frame.ts:98 (storedPose), packages/editing/src/actions/resize/held.ts:28 (captureHeld)          |     2 |     0 |      3 | medium   |
| D5  | The group path measures its box from unturned leaf boxes while a multi-selection uses drawn AABBs, so the two disagree                                                                                   | packages/editing/src/actions/resize/capture.ts:132 (captureBox)                                                                     |     2 |     0 |      1 | medium   |
| D6  | edgeAspect unflips a box stored flipped on the free axis                                                                                                                                                 | packages/editing/src/actions/resize/aspect.ts:13 (edgeAspect)                                                                       |     2 |     0 |      6 | medium   |
| D7  | clampToMinSizeKeepingAspect returns null while an axis is still under its minimum                                                                                                                        | packages/editing/src/actions/resize/behaviors/clampMinSize.ts:51 (clampToMinSizeKeepingAspect)                                      |     2 |     0 |      2 | medium   |
| D8  | A selection holding a missing id takes the shared path with a lone, unturned box                                                                                                                         | packages/editing/src/actions/resize/session.ts:127 (captureResize), packages/editing/src/actions/resize/capture.ts:130 (captureBox) |     2 |     0 |      3 | low      |
| D9  | When the host commits the resize through the `commit` option, the transform is not recorded for Transform Again, which still repeats the previous transform                                              | packages/editing/src/actions/resize/action.ts:62 (onEnd, `commit` option branch)                                                    |     3 |     0 |      4 | low      |
| D10 | A node's data.minSize is enforced against its world-size box, so under a scaled parent frame the minimum-size floor is off by the frame's scale                                                          | packages/editing/src/actions/resize/minimum.ts:20 (boxMinimum)                                                                      |     5 |     0 |      1 | low      |
