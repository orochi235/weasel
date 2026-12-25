# diagram.effect.symbols: saturation

Repeated blind reviews of the area `diagram.effect.symbols` (8 files, 718 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D11 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report diagram.effect.symbols` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        7 |   7 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.43 |    $0.07 |     1.3 |
|   3 | codex  |        5 |   2 |       10 |   7 |   3 |       15.4 |    5.4 |    37.7% | $0.49 |    $0.11 |     1.4 |
|   4 | codex  |        4 |   4 |       14 |  11 |   3 |       29.1 |   15.1 |    54.8% | $0.30 |    $0.10 |     1.1 |
|   5 | codex  |        5 |   3 |       17 |  12 |   5 |       28.5 |   11.5 |    45.1% | $0.40 |    $0.10 |     1.6 |
|   6 | codex  |        4 |   1 |       18 |  12 |   4 |       33.0 |   15.0 |    40.7% | $0.31 |    $0.11 |     1.2 |
|   7 | codex  |        4 |   2 |       20 |  14 |   4 |       41.0 |   21.0 |    42.6% | $0.29 |    $0.12 |     1.0 |
|   8 | codex  |        5 |   1 |       21 |  14 |   4 |       42.4 |   21.4 |    37.0% | $0.36 |    $0.13 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       19.4 |    8.4 |    29.7% |       – |
| all sources | Chao2     |         9 |       21 |        8.0 |   21.8 |    37.3% |       – |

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
| D11 | Runner seeks publish a result for the requested time before the attached clock can clamp it                | packages/diagram/src/effect/runner/useEffectRunner.ts:53 (bridgeClock)     |     4 |     5 | medium   |
| D12 | Reset can restart playback on a non-seekable clock                                                         | packages/diagram/src/effect/runner/useEffectRunner.ts:42 (bridgeClock)     |     4 |     5 | medium   |
| D13 | Downward bars can draw the stage title over the cut value                                                  | packages/diagram/src/effect/symbols.ts:40 (bar)                            |     4 |     1 | low      |
| D14 | Cut labels can still overlap an inlet after being moved                                                    | packages/diagram/src/effect/symbolParts.ts:138 (cutLabels)                 |     4 |     1 | low      |
| D15 | A diamond can put a signal inlet and a control inlet at the same point                                     | packages/diagram/src/effect/symbolParts.ts:95 (diamond)                    |     5 |     1 | medium   |
| D16 | Turned band symbols can draw adjacent cut labels on top of each other                                      | packages/diagram/src/effect/symbolParts.ts:132 (cutLabels)                 |     5 |     3 | medium   |
| D17 | Abandoning a step on a pipeline change leaves its evaluator's abort signal live                            | packages/diagram/src/effect/runner/types.ts:19 (EffectEvalContext.signal)  |     5 |     1 | medium   |
| D18 | Downward symbols skip transposing registered overrides of built-in outlines                                | packages/diagram/src/effect/symbolFlow.ts:24 (outline)                     |     6 |     2 | low      |
| D19 | Reset can start a new run on a clock with a nonzero opening position                                       | packages/diagram/src/effect/runner/useEffectRunner.ts:43 (bridgeClock)     |     7 |     1 | low      |
| D20 | Turning a banded symbol can put a cut label across an inlet wire                                           | packages/diagram/src/effect/symbolFlow.ts:63 (flowing)                     |     7 |     1 | medium   |
| D21 | Output ports accept the input-only many setting                                                            | packages/diagram/src/effect/types.ts:53 (EffectPort)                       |     8 |     1 | low      |
