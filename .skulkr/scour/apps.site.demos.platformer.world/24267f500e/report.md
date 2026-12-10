# apps.site.demos.platformer.world: saturation

Repeated blind reviews of the area `apps.site.demos.platformer.world` (5 files, 760 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.44). The next defect should cost about $0.28. `skulkr scour report apps.site.demos.platformer.world` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        1 |   0 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.14 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        3 |        3.3 |    0.3 |    33.3% |       – |
| all sources | Chao2     |         3 |        3 |        2.0 |    0.3 |    33.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                              | where                                                  | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------|------:|------:|----------|
| D1  | Finishing before enabling audio creates no music bed, so later audio context state changes go unreported and the status and enable control go stale | apps/site/demos/platformer/usePlatformerAudio.ts:90    |     2 |     1 | low      |
| D2  | advanceWorld zeros the accumulator when the outcome changes, dropping the frame's remaining time that should go to the ending                       | apps/site/demos/platformer/world.ts:270 (advanceWorld) |     – |     0 | low      |
| D3  | Input hook captures Space/arrow keys window-wide with no focus scope, blocking page scrolling outside the game and while paused                     | apps/site/demos/platformer/useInput.ts:13              |     1 |     1 | low      |
