# apps.site.demos.platformer.world: saturation

Repeated blind reviews of the area `apps.site.demos.platformer.world` (5 files, 760 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.16. `skulkr scour report apps.site.demos.platformer.world` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        1 |   0 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.14 |     0.1 |
|   3 | codex  |        3 |   3 |        5 |   5 |   0 |       11.7 |    6.7 |    80.0% | $0.29 |    $0.11 |     0.9 |
|   4 | codex  |        3 |   1 |        6 |   4 |   2 |        9.0 |    3.0 |    37.5% | $0.30 |    $0.14 |     0.9 |
|   5 | codex  |        3 |   2 |        8 |   6 |   1 |       14.0 |    6.0 |    50.3% | $0.29 |    $0.14 |     1.1 |
|   6 | codex  |        4 |   1 |        9 |   6 |   1 |       15.3 |    6.3 |    37.5% | $0.33 |    $0.16 |     1.2 |
|   7 | codex  |        7 |   3 |       12 |   8 |   1 |       24.0 |   12.0 |    34.9% | $0.33 |    $0.15 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       10 |       16.0 |    6.0 |    27.7% |       – |
| all sources | Chao2     |         8 |       13 |        7.0 |   14.0 |    31.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                              | where                                                                             | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Finishing before enabling audio creates no music bed, so later audio context state changes go unreported and the status and enable control go stale | apps/site/demos/platformer/usePlatformerAudio.ts:90                               |     2 |     1 | low      |
| D2  | advanceWorld zeros the accumulator when the outcome changes, dropping the frame's remaining time that should go to the ending                       | apps/site/demos/platformer/world.ts:270 (advanceWorld)                            |     – |     0 | low      |
| D3  | Input hook captures Space/arrow keys window-wide with no focus scope, blocking page scrolling outside the game and while paused                     | apps/site/demos/platformer/useInput.ts:13                                         |     1 |     1 | low      |
| D4  | Letter controls follow QWERTY key positions on other keyboard layouts                                                                               | apps/site/demos/platformer/useInput.ts:5 (usePlatformerInput)                     |     3 |     1 | low      |
| D5  | A canceled footstep can permanently inflate the jitter readout                                                                                      | apps/site/demos/platformer/usePlatformerAudio.ts:145 (usePlatformerAudio)         |     3 |     4 | low      |
| D6  | The ending fade loses the part of the landing frame that remains after touchdown                                                                    | apps/site/demos/platformer/world.ts:242 (stepEnding)                              |     3 |     5 | low      |
| D7  | frameWorld reports a simulation step on frames whose accumulated time is below the fixed-step threshold, when no step ran                           | apps/site/demos/platformer/world.ts:293 (frameWorld)                              |     4 |     3 | low      |
| D8  | Footsteps resume at a different phase from the visible run cycle                                                                                    | apps/site/demos/platformer/usePlatformerAudio.ts:228 (endFrame)                   |     5 |     1 | medium   |
| D9  | The footstep count includes silent bookings that a pause cannot retract                                                                             | apps/site/demos/platformer/usePlatformerAudio.ts:135 (step in usePlatformerAudio) |     5 |     1 | low      |
| D10 | Restart leaves the audio state listener attached to the old context                                                                                 | apps/site/demos/platformer/usePlatformerAudio.ts:90 (enableAudio)                 |     6 |     2 | low      |
| D11 | Keyboard gameplay intercepts browser shortcuts while the stage is focused                                                                           | apps/site/demos/platformer/useInput.ts:13 (usePlatformerInput)                    |     7 |     1 | medium   |
| D12 | Resizing the stage by keyboard also sends movement input to the game                                                                                | apps/site/demos/platformer/useInput.ts:13 (usePlatformerInput)                    |     7 |     1 | medium   |
| D13 | The ending title clips when the stage is narrowed                                                                                                   | apps/site/demos/platformer/skin.ts:134 (drawEnding)                               |     7 |     1 | medium   |
