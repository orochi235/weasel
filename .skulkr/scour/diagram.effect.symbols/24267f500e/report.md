# diagram.effect.symbols: saturation

Repeated blind reviews of the area `diagram.effect.symbols` (8 files, 718 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.12. `skulkr scour report diagram.effect.symbols` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        7 |   7 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.43 |    $0.07 |     1.3 |
|   3 | codex  |        5 |   2 |       10 |   7 |   3 |       15.4 |    5.4 |    37.7% | $0.49 |    $0.11 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       10 |       16.1 |    6.1 |    41.9% |       – |
| all sources | Chao2     |         4 |       10 |        3.0 |    6.1 |    41.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                                      | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | Parameter summary formats with step decimals capped at 20 places, so a tiny nonzero value displays as zero | packages/diagram/src/effect/stageTypes.ts:28                               |     1 |     1 | –        |
| D2  | Unmounting during an asynchronous step can restart evaluation after teardown                               | packages/diagram/src/effect/runner/useEffectRunner.ts:73 (useEffectRunner) |     2 |     1 | medium   |
| D3  | Resetting a clock-backed runner leaves the clock at its old time                                           | packages/diagram/src/effect/runner/useEffectRunner.ts:66 (useEffectRunner) |     2 |     2 | medium   |
| D4  | Evaluator documentation gives the wrong downstream behavior for display errors                             | packages/diagram/src/effect/runner/types.ts:28 (EffectEvaluator)           |     2 |     2 | medium   |
| D5  | A clock rate change can replace a manual step with a full run                                              | packages/diagram/src/effect/runner/useEffectRunner.ts:65 (useEffectRunner) |     2 |     1 | medium   |
| D6  | Switch signal ports can miss the drawn contact                                                             | packages/diagram/src/effect/symbols.ts:95 (switchSymbol)                   |     2 |     2 | medium   |
| D7  | Turning a hexagon discards the interior box used to fit its title                                          | packages/diagram/src/effect/symbolFlow.ts:21 (outline)                     |     2 |     1 | low      |
| D8  | The stage palette drops numeric split definitions when instantiating decisions                             | packages/diagram/src/effect/stageTypes.ts:15 (stageFromType)               |     2 |     1 | medium   |
| D9  | Preview entries can exist for ports absent from the values map                                             | packages/diagram/src/effect/types.ts:91 (EffectStageRun)                   |     3 |     1 | low      |
| D10 | A two-band cut label sits across a straight incoming signal wire                                           | packages/diagram/src/effect/symbolParts.ts:126 (cutLabels)                 |     3 |     1 | medium   |
