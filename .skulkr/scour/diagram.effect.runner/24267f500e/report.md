# diagram.effect.runner: saturation

Repeated blind reviews of the area `diagram.effect.runner` (10 files, 766 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D18 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr ledger report diagram.effect.runner` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.44 |    $0.05 |     1.6 |
|   3 | codex  |       10 |   3 |       14 |   7 |   7 |       16.3 |    2.3 |    16.7% | $0.41 |    $0.07 |     1.2 |
|   4 | codex  |        9 |   9 |       23 |  16 |   7 |       36.7 |   13.7 |    41.3% | $0.50 |    $0.06 |     3.1 |
|   5 | codex  |       10 |   5 |       28 |  16 |  12 |       36.5 |    8.5 |    29.1% | $0.48 |    $0.07 |     4.2 |
|   6 | codex  |       11 |   3 |       31 |  15 |  12 |       38.8 |    7.8 |    22.3% | $0.50 |    $0.08 |     4.2 |
|   7 | codex  |        8 |   0 |       31 |  13 |  12 |       37.0 |    6.0 |    16.8% | $0.42 |    $0.09 |     2.8 |
|   8 | codex  |        6 |   2 |       33 |  15 |  11 |       41.9 |    8.9 |    19.1% | $0.40 |    $0.10 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       19 |       25.4 |    6.4 |    14.5% |       – |
| all sources | Chao2     |         9 |       35 |        8.0 |   11.7 |    21.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                  | where                                                                                   | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A throwing custom disposer stops output cleanup, skipping later outputs and leaving the ownership list uncleared; runPipeline's caller gets neither result nor previews | packages/diagram/src/effect/runner/pass.ts:141                                          |     – |     0 | medium   |
| D2  | Many-valued input preparation copies the accumulated value list per wire, giving quadratic work and allocation each run                                                 | packages/diagram/src/effect/runner/pass.ts:62                                           |     – |     0 | low      |
| D3  | A preview/format failure after successful evaluation withholds valid outputs from downstream stages, so results depend on whether previews are enabled                  | packages/diagram/src/effect/runner/pass.ts:108                                          |     1 |     1 | –        |
| D4  | An aborted empty pipeline resolves successfully instead of rejecting                                                                                                    | packages/diagram/src/effect/runner/pass.ts:132 (step)                                   |     2 |     2 | low      |
| D5  | Concurrent pass steps skip stages that are still waiting for values                                                                                                     | packages/diagram/src/effect/runner/pass.ts:132 (step)                                   |     2 |     2 | medium   |
| D6  | A disposed pass can retain outputs created after disposal, so they are never cleaned up                                                                                 | packages/diagram/src/effect/runner/pass.ts:144 (dispose)                                |     2 |     2 | medium   |
| D7  | The documentation of preview failure promises different downstream behavior from what the code does                                                                     | packages/diagram/src/effect/runner/runPipeline.ts:7 (runPipeline)                       |     2 |     2 | low      |
| D8  | Changing runner settings frees inputs while an in-flight step is still using them                                                                                       | packages/diagram/src/effect/runner/runner.ts:71 (drop)                                  |     2 |     2 | medium   |
| D9  | Reset can restart an in-flight step and publish its result after the run was cleared                                                                                    | packages/diagram/src/effect/runner/runner.ts:93 (stepRun)                               |     2 |     2 | medium   |
| D10 | Adding a run cost can duplicate an existing scene ID                                                                                                                    | packages/diagram/src/effect/run.ts:176 (costSpec)                                       |     2 |     1 | low      |
| D11 | A failed preview can close a bitmap still present in the run                                                                                                            | packages/diagram/src/effect/runner/pass.ts:90 (shown)                                   |     2 |     1 | low      |
| D12 | Drawing an intermediate run can close a bitmap a newer run still holds                                                                                                  | packages/diagram/src/effect/runner/runner.ts:203 (drawn)                                |     2 |     2 | low      |
| D13 | Deep acyclic pipelines can overflow the stack in cycle detection                                                                                                        | packages/diagram/src/effect/runner/order.ts:58 (cycleMembers)                           |     2 |     1 | low      |
| D14 | Passing a sink's many-input array to a scalar value kind breaks its preview                                                                                             | packages/diagram/src/effect/runner/pass.ts:79 (shown)                                   |     3 |     1 | medium   |
| D15 | Cost and error labels detach from stages inside nodeGraph clusters                                                                                                      | packages/diagram/src/effect/run.ts:167 (costSpec)                                       |     3 |     1 | medium   |
| D16 | A delayed acknowledgement of a cleared view closes previews from a newer run                                                                                            | packages/diagram/src/effect/runner/runner.ts:200 (drawn)                                |     3 |     1 | medium   |
| D17 | A populated preview loses its body row during relayout                                                                                                                  | packages/diagram/src/effect/run.ts:82 (paintRun)                                        |     4 |     4 | medium   |
| D18 | A missing port can put working stages on a false cycle                                                                                                                  | packages/diagram/src/effect/runner/order.ts:22 (runOrder)                               |     4 |     5 | medium   |
| D19 | A wire to a deleted input causes its target to run                                                                                                                      | packages/diagram/src/effect/runner/pass.ts:200 (inputsOf)                               |     4 |     3 | medium   |
| D20 | A seek or played frame changes the subscribed time without notifying subscribers                                                                                        | packages/diagram/src/effect/runner/runner.ts:224 (seekAt)                               |     4 |     2 | medium   |
| D21 | Two resets coalesced into one render leave a skipped run's bitmaps open                                                                                                 | packages/diagram/src/effect/runner/previews.ts:54 (publishedPreviews.drawn)             |     4 |     5 | medium   |
| D22 | A bitmap used as both output and preview is closed before it can be drawn                                                                                               | packages/diagram/src/effect/runner/pass.ts:224 (disposeOutputs)                         |     4 |     3 | medium   |
| D23 | An abandoned evaluator can still start preview work and delay the next run                                                                                              | packages/diagram/src/effect/runner/pass.ts:95 (createOwnedPass.evaluate)                |     4 |     5 | medium   |
| D24 | Hiding previews leaves their GPU textures allocated                                                                                                                     | packages/diagram/src/effect/releaseReplaced.ts:12 (useReleaseReplaced)                  |     4 |     1 | low      |
| D25 | A faded off-page wire leaves its tag background at full opacity                                                                                                         | packages/diagram/src/effect/run.ts:152 (dimmed)                                         |     4 |     1 | low      |
| D26 | Dropping a step pass can abort an evaluator after the last reachable stage                                                                                              | packages/diagram/src/effect/runner/pass.ts:108 (advance)                                |     5 |     2 | low      |
| D27 | A wire can become a preview image with preview slots disabled                                                                                                           | packages/diagram/src/effect/run.ts:82 (paintRun)                                        |     5 |     1 | low      |
| D28 | A queued seek can publish an older result after the newest seek                                                                                                         | packages/diagram/src/effect/runner/runner.ts:162 (runQueue.latest)                      |     5 |     2 | medium   |
| D29 | A borrowed alias can suppress disposal of an owned value                                                                                                                | packages/diagram/src/effect/runner/pass.ts:226 (disposeOutputs)                         |     5 |     2 | medium   |
| D30 | Stepping onto a bypassed stage removes its dashed outline                                                                                                               | packages/diagram/src/effect/run.ts:89 (paintRun)                                        |     5 |     1 | low      |
| D31 | Double-click can claim a cluster rename and then do nothing                                                                                                             | packages/diagram/src/effect/renameClusterAction.ts:32 (createRenameClusterContribution) |     6 |     3 | medium   |
| D32 | Two params with the same effective key silently collapse to one evaluator value                                                                                         | packages/diagram/src/effect/runner/params.ts:5 (paramValues)                            |     6 |     1 | low      |
| D33 | A playback tick can replace the target of a pending seek                                                                                                                | packages/diagram/src/effect/runner/runner.ts:225 (createEffectRunner)                   |     6 |     1 | medium   |
| D34 | A queued pass step reports completion when disposal abandons it                                                                                                         | packages/diagram/src/effect/runner/pass.ts:137 (createOwnedPass step)                   |     8 |     1 | low      |
| D35 | An old output port carrying many breaks display of a valid scalar result                                                                                                | packages/diagram/src/effect/runner/pass.ts:172 (shown)                                  |     8 |     1 | medium   |
