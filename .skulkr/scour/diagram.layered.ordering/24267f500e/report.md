# diagram.layered.ordering: saturation

Repeated blind reviews of the area `diagram.layered.ordering` (10 files, 1396 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.14. `skulkr scour report diagram.layered.ordering` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.2 |
|   2 | codex  |        3 |   3 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $0.49 |    $0.16 |     1.5 |
|   3 | codex  |        5 |   4 |        8 |   7 |   1 |       15.0 |    7.0 |    68.1% | $0.45 |    $0.13 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        7 |       10.8 |    3.8 |    56.3% |       – |
| all sources | Chao2     |         4 |        9 |        3.0 |   10.5 |    73.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                    | where                                                    | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------|------:|------:|----------|
| D1  | Label row assignment rescans and filters every labeled gap per rank/label lookup, making row numbering quadratic on long labeled chains   | packages/diagram/src/layered/expand.ts:67                |     – |     0 | low      |
| D2  | Level-edge obstruction check uses endpoint box centers instead of named port positions, missing boxes in the actual port-to-port corridor | packages/diagram/src/layered/level.ts:117                |     1 |     1 | –        |
| D3  | A movable cluster spanning two ranks can cause a feasible pin to be rejected                                                              | packages/diagram/src/layered/across.ts:103 (settleLevel) |     2 |     2 | medium   |
| D4  | A wide edge label can trigger an outward swap while its wire is inside the drawing                                                        | packages/diagram/src/layered/inward.ts:67 (turnOutward)  |     2 |     1 | low      |
| D5  | A previous layout's port assignments can cause a spurious side-by-side detour                                                             | packages/diagram/src/layered/level.ts:71 (levelRoutes)   |     2 |     1 | medium   |
| D6  | Pin clearance uses a smaller cluster box than the one drawn                                                                               | packages/diagram/src/layered/across.ts:176 (spanOf)      |     3 |     1 | medium   |
| D7  | A level-edge detour can cross a node on its way out                                                                                       | packages/diagram/src/layered/level.ts:146 (around)       |     3 |     1 | medium   |
| D8  | A level-edge detour treats the bounding rectangle of the direct segment as occupied                                                       | packages/diagram/src/layered/level.ts:126 (between)      |     3 |     1 | low      |
| D9  | Reordering edges can change which edge is reversed with node order fixed                                                                  | packages/diagram/src/layered/cycles.ts:18 (backEdges)    |     3 |     1 | low      |
