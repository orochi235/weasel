# diagram.avoid.search: saturation

Repeated blind reviews of the area `diagram.avoid.search` (11 files, 1493 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.10. `skulkr scour report diagram.avoid.search` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.2 |
|   2 | codex  |       11 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.49 |    $0.06 |     1.8 |
|   3 | codex  |        8 |   1 |       12 |   5 |   7 |       13.2 |    1.2 |    11.0% | $0.43 |    $0.09 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       11 |       11.6 |    0.6 |     4.9% |       – |
| all sources | Chao2     |         4 |       13 |        3.0 |    1.9 |    16.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                             | where                                                             | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|----------|
| D1  | Exhausted preview budget returns old preview route for a now-locked connector before checking locked                               | packages/diagram/src/avoid/router.ts:209                          |     – |     0 | low      |
| D2  | Early return on no eligible edges keeps stale held routes and committed input, so a returning edge ID reuses an unmaintained route | packages/diagram/src/avoid/specRoutes.ts:129                      |     1 |     2 | low      |
| D3  | Labels of non-avoiding connectors are not obstacles, so avoiding connectors route through them                                     | packages/diagram/src/avoid/sceneInput.ts:85                       |     1 |     1 | –        |
| D4  | Connectors skipped for unusable endpoints lose their label obstacles                                                               | packages/diagram/src/avoid/sceneInput.ts:130 (avoidSceneInput)    |     2 |     2 | medium   |
| D5  | Container headers can reuse real node IDs                                                                                          | packages/diagram/src/avoid/sceneInput.ts:34 (headerIdOf)          |     2 |     2 | low      |
| D6  | A failed connector's fallback can be written back as a successful avoid route                                                      | packages/diagram/src/avoid/router.ts:274 (bundleOf)               |     2 |     1 | medium   |
| D7  | The search limit omits labels attached to routed connectors                                                                        | packages/diagram/src/avoid/router.ts:137 (commit)                 |     2 |     1 | medium   |
| D8  | Later routes can place labels across routes already accepted in the same commit                                                    | packages/diagram/src/avoid/router.ts:240 (routeDirty)             |     2 |     2 | medium   |
| D9  | The property-test oracle accepts routes through other connectors' labels                                                           | packages/diagram/src/avoid/scenes.fixture.ts:141 (checkRoutes)    |     2 |     2 | low      |
| D10 | Aligned ports in open space cannot take a detour to satisfy their headings                                                         | packages/diagram/src/avoid/search.ts:56 (legEnds)                 |     2 |     2 | medium   |
| D11 | A straight run split at an authored waypoint loses its crossing penalty                                                            | packages/diagram/src/avoid/segments.ts:81 (crossings)             |     2 |     2 | medium   |
| D12 | Unlocking a seeded connector can leave its old route in place                                                                      | packages/diagram/src/avoid/router.ts:174 (createAvoidRouter.seed) |     2 |     2 | medium   |
| D13 | Routing specs overwrites a locked connector's stored route                                                                         | packages/diagram/src/avoid/specRoutes.ts:120 (createSpecRouter)   |     2 |     1 | medium   |
| D14 | Rotary drags can move ports without selecting their connectors for preview                                                         | packages/diagram/src/avoid/router.ts:130 (preview)                |     3 |     1 | medium   |
