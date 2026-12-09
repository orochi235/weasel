# animator.engine.handoff: saturation

Repeated blind reviews of the area `animator.engine.handoff` (7 files, 1009 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $2.18. `skulkr scour report animator.engine.handoff` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $1.25 |    $0.62 |     3.5 |
|   2 | claude |        2 |   2 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $1.23 |    $0.62 |     4.2 |
|   3 | claude |        2 |   1 |        5 |   4 |   1 |        7.0 |    2.0 |    53.3% | $1.29 |    $0.75 |     4.5 |
|   4 | claude |        1 |   0 |        5 |   3 |   2 |        6.7 |    1.7 |    29.7% | $1.48 |    $1.05 |     5.0 |
|   5 | claude |        2 |   0 |        5 |   2 |   2 |        5.8 |    0.8 |    14.8% | $1.10 |    $1.27 |     3.6 |
|   6 | codex  |        1 |   1 |        6 |   3 |   2 |        7.9 |    1.9 |    23.7% | $0.22 |    $1.09 |     0.1 |
|   7 | codex  |        1 |   1 |        7 |   4 |   2 |       10.4 |    3.4 |    31.2% | $0.22 |    $0.97 |     0.1 |
|   8 | codex  |        1 |   0 |        7 |   3 |   3 |        8.3 |    1.3 |    19.4% | $0.14 |    $0.99 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |        2 |        2.0 |    0.0 |    20.0% |       – |
| claude         | Chao2     |        14 |       12 |       16.2 |    4.2 |    25.9% |       – |
| all sources    | Chao2     |        18 |       14 |        8.0 |    4.6 |    26.9% |       – |
| claude × codex | Chapman   |         – |        7 |       17.0 |   10.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                     | where                                                                                                                           | first | claude | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A compositor run stays one frame out of place after an outside clock reverses at the same speed                                                                            | packages/animator/src/engine/core.ts:136 (follow)                                                                               |     1 |      3 |     0 | low      |
| D2  | `ctx.afterFrame` called during a frame's after-ticks or its refold is stranded when nothing else is awake                                                                  | packages/animator/src/engine/core.ts:116 (ctx.afterFrame)                                                                       |     1 |      2 |     0 | low      |
| D3  | A compositor coast or spring is capped at 60 s (LONGEST_MS) where the main-thread run keeps going, and with decay's defaults almost every coast reaches the cap            | packages/animator/src/engine/handoff/motion.ts:118 (physicsMotion)                                                              |     2 |      2 |     0 | medium   |
| D4  | Releasing a run that is playing backward cancels its browser animation without writing an inline value, so the committed destination can flash for a frame                 | packages/animator/src/engine/handoff/run.ts:138 (release)                                                                       |     2 |      1 |     0 | low      |
| D5  | Before the first frame tick, wall() treats the host's now() as document-timeline time, so the first compositor handoff on a custom-clock host is placed seconds off        | packages/animator/src/engine/core.ts:240 (createPacing, host.wall)                                                              |     3 |      1 |     0 | low      |
| D6  | Two late frame timestamps after an intervening clock read can move the frame baseline backward, so the next forward frame counts already-elapsed time twice                | packages/animator/src/engine/frame.ts:121                                                                                       |     6 |      0 |     1 | low      |
| D7  | A throwing style callback in release skips browser cancellation, handoff removal and target reset after the run is already marked gone, stranding the compositor animation | packages/animator/src/engine/handoff/run.ts:117 (release)                                                                       |     7 |      0 |     2 | medium   |
| D8  | A handed-off run released while paused and playing backward continues forward                                                                                              | packages/animator/src/engine/handoff/run.ts:107 (release)                                                                       |     – |      0 |     0 | medium   |
| D9  | A throw from onDone in a taken-back run's continuation leaves the original run's row on the table forever                                                                  | packages/animator/src/engine/handoff/run.ts:113 (release, done callback)                                                        |     – |      0 |     0 | low      |
| D10 | A taken-back compositor run's row stays on the table forever when its main-thread continuation leaves without finishing                                                    | packages/animator/src/engine/handoff/run.ts:107 (launch → release)                                                              |     – |      0 |     0 | medium   |
| D11 | follow measures a frame against a clock seeded from host.now(), which a hosted animator's outside clock may not share                                                      | packages/animator/src/engine/core.ts:151 (createAnimatorCore → follow; seedClock at :62)                                        |     – |      0 |     0 | medium   |
| D12 | A target whose show throws while only a timeline hold moves it logs an error every frame and is never stopped                                                              | packages/animator/src/engine/core.ts:89 (targets stop), packages/animator/src/engine/offsets.ts:203 (createTargetBook stop)     |     – |      0 |     0 | medium   |
| D13 | Reading the clock between frames adds elapsed time that the next tick adds again, so up to one frame is counted twice                                                      | packages/animator/src/engine/core.ts:206 (createPacing → current), packages/animator/src/engine/frame.ts (tick)                 |     – |      0 |     0 | low      |
| D14 | A handed-off run whose target setter throws on end or cancel never cancels its browser animation                                                                           | packages/animator/src/engine/handoff/run.ts:110 (launch → end), packages/animator/src/engine/handoff/run.ts:156 (seed.onCancel) |     – |      0 |     0 | medium   |
