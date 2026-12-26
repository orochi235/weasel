# apps.site.demos.platformer.actors: saturation

Repeated blind reviews of the area `apps.site.demos.platformer.actors` (11 files, 720 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.37, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.37. `skulkr scour report apps.site.demos.platformer.actors` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.13 |        – |     0.1 |
|   2 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.00 |        – |     0.0 |
|   3 | codex  |        6 |   6 |        6 |   6 |   0 |       16.0 |   10.0 |    83.3% | $0.16 |    $0.05 |     1.3 |
|   4 | codex  |        5 |   3 |        9 |   7 |   2 |       18.2 |    9.2 |    53.5% | $0.30 |    $0.07 |     1.1 |
|   5 | codex  |        6 |   2 |       11 |   7 |   2 |       20.8 |    9.8 |    36.0% | $0.32 |    $0.08 |     1.3 |
|   6 | codex  |        6 |   2 |       13 |   8 |   2 |       26.3 |   13.3 |    31.6% | $0.28 |    $0.09 |     1.0 |
|   7 | codex  |        6 |   0 |       13 |   5 |   4 |       15.7 |    2.7 |    13.6% | $0.29 |    $0.11 |     1.1 |
|   8 | codex  |        3 |   3 |       16 |   8 |   4 |       23.0 |    7.0 |    21.9% | $0.38 |    $0.12 |     1.8 |
|   9 | codex  |        3 |   2 |       18 |   9 |   5 |       25.2 |    7.2 |    22.6% | $0.37 |    $0.12 |     2.1 |
|  10 | codex  |        4 |   0 |       18 |   6 |   7 |       20.3 |    2.3 |    12.2% | $0.37 |    $0.14 |     2.4 |
|  11 | codex  |        3 |   0 |       18 |   6 |   5 |       21.3 |    3.3 |    12.2% | $0.35 |    $0.16 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        5 |        5.0 |    0.0 |     4.6% |       – |
| all sources | Chao2     |        12 |       18 |       11.0 |    3.3 |    12.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                 | where                                                                | first | codex | severity |
|-----|----------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|------:|----------|
| D1  | The fade contract disagrees with the first switching step                              | apps/site/demos/platformer/animState.ts:11 (AnimState)               |     3 |     2 | low      |
| D2  | The rig's documented anchor raises the feet above the floor                            | apps/site/demos/platformer/boneRig.ts:33 (boneLocalPoses)            |     3 |     4 | low      |
| D3  | The fall clip starts at a different apex pose than the jump clip ends on               | apps/site/demos/platformer/clips.ts:77 (FALL)                        |     3 |     2 | low      |
| D4  | The hurt animation exits halfway through its recovery                                  | apps/site/demos/platformer/clips.ts:81 (HURT)                        |     3 |     1 | low      |
| D5  | Goal detection reports success before the player covers the goal center                | apps/site/demos/platformer/entities.ts:104 (atGoal)                  |     3 |     5 | low      |
| D6  | Footsteps resume at an old phase after the run pose restarts                           | apps/site/demos/platformer/footsteps.ts:11 (FOOTSTEPS)               |     3 |     3 | medium   |
| D7  | The run pose and footstep track advance at different rates during slow movement        | apps/site/demos/platformer/animState.ts:53 (advance)                 |     4 |     2 | medium   |
| D8  | A descending player can stomp a walker by entering its side                            | apps/site/demos/platformer/entities.ts:88 (resolveContacts)          |     4 |     2 | medium   |
| D9  | The descending flag extends below the pole base                                        | apps/site/demos/platformer/flagpole.ts:47 (flagY)                    |     4 |     4 | low      |
| D10 | The run clip's passing keys hold the contact angles instead of a distinct passing pose | apps/site/demos/platformer/clips.ts:52 (RUN)                         |     5 |     1 | low      |
| D11 | Catching the flagpole low freezes the player in the impact pose                        | apps/site/demos/platformer/clips.ts:93 (POLE)                        |     5 |     1 | medium   |
| D12 | Pole catch ignores the dimensions of the body it checks                                | apps/site/demos/platformer/flagpole.ts:36 (grabsPole)                |     6 |     1 | low      |
| D13 | A coin can be collected without the player touching its visible circle                 | apps/site/demos/platformer/entities.ts:96 (resolveContacts)          |     6 |     1 | low      |
| D14 | The flagpole can be caught from underneath its solid platform                          | apps/site/demos/platformer/flagpole.ts:42 (grabsPole)                |     8 |     1 | medium   |
| D15 | A retraction can erase a footstep that has already fallen                              | apps/site/demos/platformer/footstepStats.ts:55 (createFootstepStats) |     8 |     4 | medium   |
| D16 | The swarm can spawn a walker partly inside a wall                                      | apps/site/demos/platformer/entities.ts:34 (standingRow)              |     8 |     2 | low      |
| D17 | Returning to the demo after a hidden tab advances the game by a tenth of a second      | apps/site/demos/platformer/frameTimer.ts:27 (createFrameTimer.frame) |     9 |     3 | medium   |
| D18 | A descending player can enter through an enemy's side and be awarded a stomp           | apps/site/demos/platformer/entities.ts:92 (resolveContacts)          |     9 |     3 | medium   |
