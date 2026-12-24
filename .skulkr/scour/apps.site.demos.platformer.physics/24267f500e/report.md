# apps.site.demos.platformer.physics: saturation

Repeated blind reviews of the area `apps.site.demos.platformer.physics` (6 files, 721 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.40, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.40. `skulkr scour report apps.site.demos.platformer.physics` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.00 |    $0.14 |     0.0 |
|   3 | codex  |        4 |   4 |        5 |   5 |   0 |       11.7 |    6.7 |    80.0% | $0.29 |    $0.09 |     0.9 |
|   4 | codex  |        4 |   0 |        5 |   1 |   4 |        5.1 |    0.1 |     3.0% | $0.32 |    $0.15 |     1.0 |
|   5 | codex  |        3 |   1 |        6 |   2 |   2 |        6.8 |    0.8 |    11.1% | $0.29 |    $0.17 |     0.9 |
|   6 | codex  |        2 |   0 |        6 |   2 |   2 |        6.8 |    0.8 |    10.2% | $0.27 |    $0.22 |     0.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        5 |        5.2 |    0.2 |     3.3% |       – |
| all sources | Chao2     |         7 |        6 |        6.0 |    0.9 |    10.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                  | where                                                                                                             | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Grounded spike damage bounce keeps the ground flag, so a buffered or pressed jump in the refilled grace window overwrites the bounce with a normal jump | apps/site/demos/platformer/physics.ts:78 (upward impulse); apps/site/demos/platformer/world.ts:124 (spike damage) |     1 |     1 | low      |
| D2  | Spike damage extends into the air above the drawn spike                                                                                                 | apps/site/demos/platformer/physics.ts:201 (spikeOverlap)                                                          |     3 |     4 | medium   |
| D3  | The goal flag floats beside the pole throughout the slide                                                                                               | apps/site/demos/platformer/sceneWorld.ts:109 (flagpoleNodes)                                                      |     3 |     2 | low      |
| D4  | Sound playback accepts options that some or all voices ignore                                                                                           | apps/site/demos/platformer/sfx.ts:49 (playSound)                                                                  |     3 |     4 | low      |
| D5  | A jump buffered through touchdown can expire before the launch check                                                                                    | apps/site/demos/platformer/physics.ts:165 (stepBody)                                                              |     3 |     2 | medium   |
| D6  | Synchronizing a scene moves a custom flag away from its pole                                                                                            | apps/site/demos/platformer/sceneWorld.ts:192 (syncScene)                                                          |     5 |     1 | low      |
