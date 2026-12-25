# animator.targets: saturation

Repeated blind reviews of the area `animator.targets` (8 files, 1459 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D10 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report animator.targets` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.95 |    $0.95 |     1.4 |
|   2 | claude |        3 |   2 |        3 |   2 |   1 |        3.3 |    0.3 |    25.0% | $0.84 |    $0.60 |     2.4 |
|   3 | claude |        3 |   2 |        5 |   4 |   0 |        9.0 |    4.0 |    42.9% | $0.67 |    $0.49 |     2.0 |
|   4 | claude |        3 |   1 |        6 |   4 |   1 |        8.3 |    2.3 |    34.3% | $0.67 |    $0.52 |     2.0 |
|   5 | claude |        2 |   0 |        6 |   3 |   1 |        7.2 |    1.2 |    21.4% | $0.71 |    $0.64 |     1.9 |
|   6 | claude |        1 |   0 |        6 |   3 |   1 |        7.3 |    1.3 |    20.4% | $0.71 |    $0.76 |     2.1 |
|   7 | claude |        1 |   0 |        6 |   2 |   2 |        6.9 |    0.9 |    10.7% | $0.59 |    $0.86 |     1.7 |
|   8 | codex  |        0 |   0 |        6 |   2 |   2 |        6.9 |    0.9 |    11.1% | $0.21 |    $0.89 |     0.1 |
|   9 | codex  |        1 |   1 |        7 |   3 |   2 |        9.0 |    2.0 |    17.1% | $0.22 |    $0.80 |     0.1 |
|  10 | codex  |        1 |   1 |        8 |   4 |   2 |       11.6 |    3.6 |    22.5% | $0.24 |    $0.73 |     0.1 |
|  11 | codex  |        0 |   0 |        8 |   4 |   2 |       11.6 |    3.6 |    22.7% | $0.13 |    $0.74 |     0.1 |
|  12 | codex  |        1 |   1 |        9 |   5 |   2 |       14.7 |    5.7 |    27.4% | $0.15 |    $0.68 |     0.2 |
|  13 | codex  |        5 |   3 |       12 |   7 |   3 |       19.5 |    7.5 |    31.1% | $0.38 |    $0.54 |     1.7 |
|  14 | codex  |        5 |   2 |       14 |   8 |   3 |       23.9 |    9.9 |    30.3% | $0.35 |    $0.49 |     1.5 |
|  15 | codex  |        5 |   2 |       16 |   8 |   5 |       22.0 |    6.0 |    24.5% | $0.34 |    $0.45 |     1.6 |
|  16 | codex  |        6 |   3 |       19 |  10 |   5 |       28.4 |    9.4 |    26.0% | $0.36 |    $0.40 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       11 |       15.8 |    4.8 |    24.0% |       – |
| all sources    | Chao2     |        21 |       19 |       16.0 |   78.0 |    80.4% |       – |
| claude × codex | Chapman   |         – |       19 |       97.0 |   78.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                           | where                                                                                                                              | first | claude | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | An animation started from a cancel callback during useAnimator's unmount cleanup stays registered forever                                                                        | packages/animator/src/useAnimator.ts:113 (unmount cleanup)                                                                         |    13 |      0 |     2 | medium   |
| D2  | A trim target moved by a decay, physics coast or hold paints nothing until that animation ends                                                                                   | packages/animator/src/trimRegistry.ts:162 (edgeOf), also :80 (has), :113 (target's set)                                            |     1 |      4 |     0 | medium   |
| D3  | SpringOptions.interpolate is declared but never read, so setting it has no effect                                                                                                | packages/animator/src/types.ts:94 (SpringOptions.interpolate)                                                                      |     2 |      4 |     0 | medium   |
| D4  | useAnimator builds two throwaway override registries on every render                                                                                                             | packages/animator/src/useAnimator.ts:15-16 (useAnimator)                                                                           |     2 |      2 |     0 | low      |
| D5  | Removing the clock option while an animation is running leaves the animator with no frame loop, so running animations freeze                                                     | packages/animator/src/useAnimator.ts:105 (clock effect)                                                                            |     3 |      1 |     0 | medium   |
| D6  | TargetDecayOptions.friction is documented as (0, 1) and DecayOptions.friction as (0, 1], so the two docs disagree on whether 1 is allowed and only the code says which is right  | packages/animator/src/targetTypes.ts:150 (TargetDecayOptions.friction), packages/animator/src/types.ts:165 (DecayOptions.friction) |     3 |      1 |     0 | low      |
| D7  | TweenOptions documents interpolate as required for a non-number T, but the code does not require it                                                                              | packages/animator/src/types.ts:66 (TweenOptions.interpolate)                                                                       |     4 |      2 |     0 | low      |
| D8  | A released or cleared trim target still returns its stale value on read instead of throwing as documented                                                                        | packages/animator/src/trimRegistry.ts:95 (target getter)                                                                           |     9 |      0 |     1 | –        |
| D9  | A throwing cancel callback during unmount makes cancelAll() rethrow before the color and trim registries are cleared, so stale overrides persist                                 | packages/animator/src/useAnimator.ts:109 (unmount cleanup)                                                                         |    10 |      0 |     1 | –        |
| D10 | A set callback that removes the same row while remove() is stopping its running tween frees the row index twice, so two later additions share one index and overwrite each other | packages/animator/src/targetTable.ts:255 (remove)                                                                                  |    12 |      0 |     5 | medium   |
| D11 | One animator's table pass can overwrite the displayed motion of another animator's row                                                                                           | packages/animator/src/targetTable.ts:122 (pass)                                                                                    |    13 |      0 |     2 | medium   |
| D12 | A Float32 table type can be requested while the constructor creates a Float64 buffer                                                                                             | packages/animator/src/targetTable.ts:204 (createTargetTable)                                                                       |    13 |      0 |     2 | low      |
| D13 | A trim subscriber can invalidate a target during its own commit                                                                                                                  | packages/animator/src/target.ts:274 (createTarget.commit)                                                                          |    13 |      0 |     3 | medium   |
| D14 | The InterpolatorFactory type promises its interpolator a t in the unit interval, but overshooting easings pass values outside it                                                 | packages/animator/src/types.ts:26 (InterpolatorFactory)                                                                            |    14 |      0 |     1 | low      |
| D15 | clearAll() on the trim override registry can leave behind targets that its own notifications create while it is clearing                                                         | packages/animator/src/trimRegistry.ts:59 (TrimOverrideRegistry.clearAll)                                                           |    14 |      0 |     1 | low      |
| D16 | Float32 table rows can show a different value when read between frames                                                                                                           | packages/animator/src/targetTable.ts:225 (createTargetTable, flush)                                                                |    15 |      0 |     1 | low      |
| D17 | Target tween options can accept an onCancel callback that never runs                                                                                                             | packages/animator/src/types.ts:179 (Animator.tween)                                                                                |    15 |      0 |     2 | medium   |
| D18 | Removing a row can leave a new animation running on its dead target                                                                                                              | packages/animator/src/targetTable.ts:291 (remove)                                                                                  |    16 |      0 |     1 | medium   |
| D19 | Filling a target table can erase another animator's motion on a held row                                                                                                         | packages/animator/src/targetTable.ts:241 (fillRows)                                                                                |    16 |      0 |     1 | medium   |
| D20 | A target table retains its last animator after all rows stop                                                                                                                     | packages/animator/src/targetTable.ts:241 (fillRows)                                                                                |    16 |      0 |     1 | low      |
