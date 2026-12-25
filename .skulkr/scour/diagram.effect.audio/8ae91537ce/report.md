# diagram.effect.audio: saturation

Repeated blind reviews of the area `diagram.effect.audio` (14 files, 1004 lines) at the frozen commit
`8ae91537ce`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D35 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report diagram.effect.audio` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.2 |
|   2 | codex  |       13 |  12 |       14 |  13 |   1 |       33.5 |   19.5 |    75.1% | $0.50 |    $0.05 |     2.3 |
|   3 | codex  |       12 |   6 |       20 |  13 |   7 |       28.0 |    8.0 |    31.3% | $0.47 |    $0.06 |     1.8 |
|   4 | codex  |       17 |   6 |       26 |  12 |  10 |       31.4 |    5.4 |    17.5% | $0.53 |    $0.06 |     2.4 |
|   5 | codex  |       13 |   0 |       26 |   9 |   7 |       30.6 |    4.6 |    11.4% | $0.47 |    $0.08 |     1.9 |
|   6 | codex  |        8 |   8 |       34 |  17 |   7 |       51.2 |   17.2 |    22.5% | $0.32 |    $0.07 |     1.2 |
|   7 | codex  |        8 |   4 |       38 |  16 |  12 |       47.1 |    9.1 |    17.3% | $0.32 |    $0.07 |     1.1 |
|   8 | codex  |       11 |   3 |       41 |  16 |  10 |       52.2 |   11.2 |    16.0% | $0.35 |    $0.08 |     1.4 |
|   9 | codex  |        6 |   1 |       42 |  17 |   9 |       56.3 |   14.3 |    16.5% | $0.32 |    $0.08 |     1.1 |
|  10 | codex  |        8 |   1 |       43 |  17 |  10 |       56.0 |   13.0 |    15.2% | $0.31 |    $0.09 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       17 |       25.5 |    8.5 |    16.0% |       – |
| all sources | Chao2     |        10 |       43 |       10.0 |   13.0 |    15.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                  | where                                                                                          | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Reset leaves the previous audio preview samples on screen because the run is republished only when the error map changes                | packages/diagram/src/effect/audio/liveRunner.ts:153 (Reset)                                    |     1 |     2 | medium   |
| D2  | A Play overtaken by Pause/Reset/another Play still rejects when its unlock fails, because the token is checked only on the resolve path | packages/diagram/src/effect/audio/liveRunner.ts:122 (Play)                                     |     1 |     1 | –        |
| D3  | Disposing a runner closes a bitmap that the current render may still be showing                                                         | packages/diagram/src/effect/audio/livePreviews.ts:102 (dispose)                                |     2 |     3 | medium   |
| D4  | A second Play clears a source's error without retrying that source                                                                      | packages/diagram/src/effect/audio/liveRunner.ts:125 (play)                                     |     2 |     4 | medium   |
| D5  | A wiring edit clears the error of a source that is still stopped                                                                        | packages/diagram/src/effect/audio/liveSync.ts:160 (syncGraph)                                  |     2 |     4 | medium   |
| D6  | An ordinary exception from a custom source can't be tied to the stage that threw it                                                     | packages/diagram/src/effect/audio/liveSync.ts:185 (startGraph)                                 |     2 |     4 | medium   |
| D7  | A subscriber that pauses during a failed Play leaves the playing state true                                                             | packages/diagram/src/effect/audio/liveRunner.ts:129 (play)                                     |     2 |     3 | medium   |
| D8  | A stop hook that throws leaves the runner reporting playback after the graph has stopped                                                | packages/diagram/src/effect/audio/liveRunner.ts:135 (pause)                                    |     2 |     3 | medium   |
| D9  | A disposal hook that throws leaves Reset stuck on a disposed graph                                                                      | packages/diagram/src/effect/audio/liveRunner.ts:156 (reset)                                    |     2 |     2 | medium   |
| D10 | A non-finite numeric param passes planning, while the same value given as text fails                                                    | packages/diagram/src/effect/audio/nodes.ts:27 (givenNumber)                                    |     2 |     4 | medium   |
| D11 | Lowering an extended delay time rebuilds a node that could have taken the new time                                                      | packages/diagram/src/effect/audio/nodes.ts:77 (audioDelay.settings)                            |     2 |     1 | low      |
| D12 | A failed build leaves stages that depend only on its missing signal in the live graph                                                   | packages/diagram/src/effect/audio/liveSync.ts:65 (prune)                                       |     2 |     2 | low      |
| D13 | Updating the pipeline and the source together briefly plays the new wiring with the old buffer                                          | packages/diagram/src/effect/audio/useFollowAudioRunner.ts:32 (useFollowAudioRunner)            |     2 |     3 | medium   |
| D14 | An error during disposal stops cleanup of the remaining refused node definitions                                                        | packages/diagram/src/effect/audio/liveSync.ts:158 (syncGraph)                                  |     2 |     2 | low      |
| D15 | Removing the last tapped stage in a sync leaves its old preview in the runner's state                                                   | packages/diagram/src/effect/audio/liveRunner.ts:101 (sync)                                     |     3 |     3 | medium   |
| D16 | An input port that takes a single wire sums several incoming sources instead of rejecting them                                          | packages/diagram/src/effect/audio/plan.ts:80 (livePlan)                                        |     3 |     1 | medium   |
| D17 | The React audio hooks throw during server rendering                                                                                     | packages/diagram/src/effect/audio/useFollowAudioRunner.ts:36 (useFollowAudioRunner)            |     3 |     1 | medium   |
| D18 | Detaching a runner the caller owns leaves the last rendered bitmap open                                                                 | packages/diagram/src/effect/audio/useFollowAudioRunner.ts:57 (useFollowAudioRunner)            |     3 |     3 | medium   |
| D19 | A refused structural edit can dispose a node definition the live graph still owns                                                       | packages/diagram/src/effect/audio/liveSync.ts:158 (syncGraph)                                  |     3 |     2 | medium   |
| D20 | A failure while wiring the graph can leave a phantom node behind that blocks recovery                                                   | packages/diagram/src/effect/audio/liveSync.ts:132 (applyStructure)                             |     3 |     1 | low      |
| D21 | Changing a stage's preview port while paused keeps the preview under the old key                                                        | packages/diagram/src/effect/audio/livePreviews.ts:88 (carry)                                   |     4 |     1 | low      |
| D22 | A source that recovers when restarted keeps the error recorded at its live insertion                                                    | packages/diagram/src/effect/audio/liveSync.ts:162 (syncGraph)                                  |     4 |     2 | medium   |
| D23 | Bypassing a mix fed only on its second input silences its output                                                                        | packages/diagram/src/effect/audio/plan.ts:80 (livePlan)                                        |     4 |     1 | medium   |
| D24 | Wires between mismatched port types are accepted for playback and can create false feedback loops                                       | packages/diagram/src/effect/audio/plan.ts:61 (livePlan)                                        |     4 |     2 | medium   |
| D25 | The scope can draw a steady audible tone as an almost flat line                                                                         | packages/diagram/src/effect/audio/scope.ts:29 (drawScope)                                      |     4 |     1 | low      |
| D26 | An inharmonic oscillator setting passes preflight but fails to build                                                                    | packages/diagram/src/effect/audio/nodes.ts:91 (audioStageNodes)                                |     4 |     1 | low      |
| D27 | Recovering from a failed setter in a multi-parameter update re-applies the setters that already succeeded, so each runs twice           | packages/diagram/src/effect/audio/liveRunner.ts:68 (applySets)                                 |     – |     0 | medium   |
| D28 | A partially failed graph start leaves the healthy sources playing while the runner's state stays paused                                 | packages/diagram/src/effect/audio/liveRunner.ts:255                                            |     – |     0 | medium   |
| D29 | Live audio previews always land on port `out` regardless of the stage's actual output port name                                         | packages/diagram/src/effect/audio/livePreviews.ts:73 (createLivePreviews → draw)               |     – |     0 | low      |
| D30 | A bypassed stage whose ports are not typed `audio` cuts the signal instead of passing it through                                        | packages/diagram/src/effect/audio/plan.ts:73 (livePlan)                                        |     – |     0 | low      |
| D31 | An edit that changes the errors while paused wipes the previews already drawn, and they stay blank until play                           | packages/diagram/src/effect/audio/liveRunner.ts:226 (publishErrors), liveRunner.ts:271 (frame) |     – |     0 | low      |
| D32 | Live audio runner draws every scope and spectrum at the default 48-unit size, ignoring the look's previewSize                           | packages/diagram/src/effect/audio/livePreviews.ts:74 (createLivePreviews → draw)               |     – |     0 | low      |
| D33 | A structural batch the graph refuses blocks every param write in that sync and every later sync until the structure changes             | packages/diagram/src/effect/audio/liveRunner.ts:237 (createLiveAudioRunner → sync)             |     – |     0 | low      |
| D34 | A delay node's maximum delay time is fixed when it is built, so a time later raised as a level past that maximum is not honored         | packages/diagram/src/effect/audio/nodes.ts:87 ('audio.delay')                                  |     – |     0 | low      |
| D35 | A build discarded by pruning never gets disposed                                                                                        | packages/diagram/src/effect/audio/liveSync.ts:126 (buildablePlan)                              |     6 |     5 | medium   |
| D36 | Two stages can install wrappers around the same source def                                                                              | packages/diagram/src/effect/audio/liveSync.ts:103 (buildablePlan)                              |     6 |     5 | medium   |
| D37 | A subscriber reset can publish a stopped state after a newer transport action                                                           | packages/diagram/src/effect/audio/liveTransport.ts:57 (reset)                                  |     6 |     1 | low      |
| D38 | A muted source still blocks another wire into a single-wire input                                                                       | packages/diagram/src/effect/audio/plan.ts:94 (livePlan)                                        |     6 |     2 | medium   |
| D39 | Bypass ignores a fed fallback input when a same-type input is silent                                                                    | packages/diagram/src/effect/audio/plan.ts:52 (throughPort)                                     |     6 |     5 | medium   |
| D40 | Drawing after detaching a consumer accumulates its offscreen frames                                                                     | packages/diagram/src/effect/audio/livePreviews.ts:132 (createLivePreviews)                     |     6 |     5 | medium   |
| D41 | A disposed runner continues retaining subscribers                                                                                       | packages/diagram/src/effect/audio/liveRunner.ts:74 (createLiveAudioRunner)                     |     6 |     4 | low      |
| D42 | A source that throws undefined makes play resolve successfully                                                                          | packages/diagram/src/effect/audio/liveTransport.ts:27 (play)                                   |     6 |     1 | low      |
| D43 | A disposed runner still reports that it is playing                                                                                      | packages/diagram/src/effect/audio/liveRunner.ts:75 (dispose)                                   |     7 |     1 | low      |
| D44 | Bypass can substitute an unrelated source into a differently typed output                                                               | packages/diagram/src/effect/audio/plan.ts:83 (livePlan)                                        |     7 |     2 | medium   |
| D45 | Reset first publishes a fresh graph as playing                                                                                          | packages/diagram/src/effect/audio/liveTransport.ts:57 (reset)                                  |     7 |     4 | medium   |
| D46 | A throwing disposal hook prevents a replaced runner's previews from being retired                                                       | packages/diagram/src/effect/audio/useLiveAudioRunner.ts:41 (useLiveAudioRunner)                |     7 |     2 | low      |
| D47 | A refused batch can dispose the same processor def twice                                                                                | packages/diagram/src/effect/audio/liveSync.ts:207 (syncGraph)                                  |     8 |     1 | low      |
| D48 | A failed connection can be recorded as live and never retried                                                                           | packages/diagram/src/effect/audio/liveSync.ts:153 (applyStructure)                             |     8 |     1 | medium   |
| D49 | A factory reuse error can restore a processor that pruning found unfed                                                                  | packages/diagram/src/effect/audio/liveSync.ts:127 (buildablePlan)                              |     8 |     1 | low      |
| D50 | A bypassed source can silence a mix that has another live input                                                                         | packages/diagram/src/effect/audio/plan.ts:82 (livePlan)                                        |     9 |     1 | medium   |
| D51 | Bypassing a summing stage can overfill a single-input port without an error                                                             | packages/diagram/src/effect/audio/plan.ts:85 (livePlan)                                        |    10 |     1 | medium   |
