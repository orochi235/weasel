# animator_2: saturation

Repeated blind reviews of the area `animator_2` (5 files, 871 lines) at the frozen commit
`a9a18d764e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: the next defect would cost about $0.37, over the limit of $0.29 (4× the $0.07 going rate). The next defect should cost about $0.37. `skulkr scour report animator_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.30 |    $0.08 |     1.3 |
|   2 | codex  |        6 |   5 |        9 |   8 |   1 |       16.0 |    7.0 |    64.0% | $0.32 |    $0.07 |     1.8 |
|   3 | codex  |        5 |   1 |       10 |   6 |   3 |       14.0 |    4.0 |    26.7% | $0.38 |    $0.10 |     1.8 |
|   4 | codex  |        2 |   1 |       11 |   7 |   2 |       20.2 |    9.2 |    34.6% | $0.36 |    $0.12 |     1.8 |
|   5 | codex  |        3 |   0 |       11 |   6 |   3 |       15.8 |    4.8 |    24.0% | $0.38 |    $0.16 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         7 |        1 |        1.0 |    0.0 |     0.0% |       – |
| codex       | Chao2     |        18 |       11 |       16.7 |    5.7 |    28.3% |       – |
| all sources | Chao2     |        25 |       12 |        5.0 |    5.8 |    25.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                 | where                                                                 | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | A stagger child that has already finished is counted done before it is added, and is still kept as a live child                                        | packages/animator/src/stagger.ts:262 (runStagger fire)                |     – |     0 | low      |
| D2  | A rejected foreign handle leaves local animations from the same factory running                                                                        | packages/animator/src/stagger.ts:298 (runStagger)                     |     1 |     4 | medium   |
| D3  | A cancellation error can hide the foreign-handle diagnostic                                                                                            | packages/animator/src/stagger.ts:299 (runStagger)                     |     1 |     1 | low      |
| D4  | A target hidden behind an unknown item type can redirect an onTick tween                                                                               | packages/animator/src/stagger.ts:335 (perItem)                        |     1 |     1 | medium   |
| D5  | Pausing the first item of a large due batch can lose every remaining item                                                                              | packages/animator/src/stagger.ts:154 (CompositeHandle.startDue)       |     1 |     2 | low      |
| D6  | Callback stagger spring options advertise an interpolator that is ignored                                                                              | packages/animator/src/staggerTypes.ts:54 (StaggerSpringOptions)       |     2 |     1 | low      |
| D7  | A delayed factory can make two staggers wait on each other forever                                                                                     | packages/animator/src/stagger.ts:284 (runStagger)                     |     2 |     4 | medium   |
| D8  | An already-due negative delay loses its elapsed time at startup                                                                                        | packages/animator/src/stagger.ts:158 (CompositeHandle.startDue)       |     2 |     1 | low      |
| D9  | A parent stagger replaces its child's configured playback speed instead of composing with it                                                           | packages/animator/src/stagger.ts:205 (CompositeHandle.applyTimeScale) |     2 |     2 | medium   |
| D10 | Resuming a stagger also resumes children that were already paused on their own                                                                         | packages/animator/src/stagger.ts:197 (CompositeHandle.applyResume)    |     2 |     2 | medium   |
| D11 | Callback overloads of the stagger builder accept targets whose value type is unrelated to the animated value, so they can be moved with the wrong type | packages/animator/src/staggerTypes.ts:130 (StaggerBuilder)            |     3 |     1 | medium   |
| D12 | A forward-running stagger can discard a nested stagger when the animator is reversed                                                                   | packages/animator/src/stagger.ts:156 (CompositeHandle.startDue)       |     4 |     1 | medium   |
