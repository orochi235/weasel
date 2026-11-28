# simulation: saturation

Repeated blind reviews of the area `simulation` (8 files, 677 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 15%, the next defect would cost over $1.96, or 40 occasions have run.
Stopped: ready to fix: 13.3 known defects per thousand lines, at least 5. The next defect should cost about $0.57. `skulkr scour report simulation` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.23 |    $0.11 |     0.1 |
|   2 | claude |        4 |   3 |        5 |   4 |   1 |        9.0 |    4.0 |    44.4% | $0.98 |    $0.24 |     2.1 |
|   3 | claude |        2 |   2 |        7 |   6 |   1 |       19.0 |   12.0 |    64.3% | $0.52 |    $0.25 |     1.4 |
|   4 | claude |        3 |   1 |        8 |   6 |   1 |       21.5 |   13.5 |    49.1% | $0.51 |    $0.28 |     1.3 |
|   5 | claude |        3 |   1 |        9 |   6 |   2 |       16.2 |    7.2 |    36.7% | $0.54 |    $0.31 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |        8 |       12.7 |    4.7 |    32.9% |       – |
| all sources    | Chao2     |         5 |        9 |       16.2 |    7.2 |    36.7% |       – |
| codex × claude | Chapman   |         – |        9 |       12.5 |    3.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                   | where                                                                    | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Calling stop inside onTick on the RAF path doesn't stop the loop: another frame gets queued after the callback returns                                                                   | packages/simulation/src/useSteps.ts:34                                   |     1 |     1 |      3 | medium   |
| D2  | setForces installs the replacement forces before initializing them, so a throwing initializer leaves uninitialized forces running on later ticks, and a retry skips their initialization | packages/simulation/src/createSimulation.ts:137 (setForces)              |     1 |     1 |      0 | medium   |
| D3  | A looping clock drops up to a frame's worth of steps at every pass boundary                                                                                                              | packages/simulation/src/clockSteps.ts:33 (owed)                          |     2 |     0 |      1 | low      |
| D4  | A node with a NaN position or velocity is not primed, unlike d3-force                                                                                                                    | packages/simulation/src/createSimulation.ts:96 (prime)                   |     2 |     0 |      2 | low      |
| D5  | Changing clock no longer restarts a stopped simulation, contradicting the ruling in docs/unruled.md                                                                                      | packages/simulation/src/useSimulation.ts:71 (layout effect)              |     2 |     0 |      1 | low      |
| D6  | Clock-driven stepping runs every owed step in one frame with no cap, so a fast or jumping clock on a warm simulation freezes the page                                                    | packages/simulation/src/useSteps.ts:51 (useSteps, clock.onFrame handler) |     3 |     0 |      2 | medium   |
| D7  | setForces called again with the same array after a force was pushed into it never initializes the new force                                                                              | packages/simulation/src/createSimulation.ts:126 (setForces)              |     3 |     0 |      1 | low      |
| D8  | stop() then restart() inside one clock frame still runs the rest of that frame's owed steps after the clock rebases                                                                      | packages/simulation/src/useSteps.ts:52 (onFrame loop), :59 (start)       |     4 |     0 |      1 | low      |
| D9  | A clock advancing by exactly `step` ms each frame owes 0 then 2 steps on alternating frames because floor is applied to an imprecise float quotient                                      | packages/simulation/src/clockSteps.ts:33 (owed)                          |     5 |     0 |      1 | low      |
