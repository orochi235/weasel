# diagram.avoid.obstacles: saturation

Repeated blind reviews of the area `diagram.avoid.obstacles` (14 files, 1327 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.09. `skulkr scour report diagram.avoid.obstacles` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.15 |    $0.15 |     0.1 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.45 |    $0.05 |     1.5 |
|   3 | codex  |        9 |   2 |       13 |   6 |   7 |       14.7 |    1.7 |    13.8% | $0.38 |    $0.08 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       12 |       12.9 |    0.9 |     6.9% |       – |
| all sources | Chao2     |         4 |       14 |        3.0 |    2.6 |    20.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                 | where                                                        | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------|------:|------:|----------|
| D1  | Resize with fixed top-left corner leaves preview route stale because still() compares only x and y, ignoring bounds size and port movement                                             | packages/diagram/src/avoid/install.ts:96 (still)             |     – |     0 | medium   |
| D2  | Failed connector stays on fallback routing after removing an obstacle that blocked its avoiding route, since obstacle edits re-select it only on endpoint change or route intersection | packages/diagram/src/avoid/dirty.ts:108                      |     1 |     1 | –        |
| D3  | Unrouted connectors are indexed along chords instead of their drawn orthogonal legs                                                                                                    | packages/diagram/src/avoid/dirty.ts:79 (fullRoute)           |     2 |     2 | medium   |
| D4  | Changing a label's owning edge can leave a newly blocked route untouched                                                                                                               | packages/diagram/src/avoid/dirty.ts:12 (sameObstacle)        |     2 |     2 | medium   |
| D5  | Drag routing ignores changes to a region's membership when its box stays fixed                                                                                                         | packages/diagram/src/avoid/dragIndex.ts:62 (frame)           |     2 |     2 | medium   |
| D6  | Port stubs can pass through a label the search is meant to avoid                                                                                                                       | packages/diagram/src/avoid/edgeRoute.ts:52 (routeEdge)       |     2 |     2 | medium   |
| D7  | Test route contexts inflate labels by the shape clearance                                                                                                                              | packages/diagram/src/avoid/avoidFixture.ts:96 (routeContext) |     2 |     1 | low      |
| D8  | Dependency-only edits skip the avoid routing pass                                                                                                                                      | packages/diagram/src/avoid/install.ts:63 (touched)           |     2 |     1 | medium   |
| D9  | Rotated shapes can trap their own port exits inside their inflated bounds                                                                                                              | packages/diagram/src/avoid/edgeRoute.ts:25 (exitOf)          |     2 |     2 | medium   |
| D10 | Nudging can turn a valid diagonal port stub away from its port normal                                                                                                                  | packages/diagram/src/avoid/nudge.ts:146 (nudgeAxis)          |     2 |     2 | medium   |
| D11 | One connector can be nudged into a different bundle member's label                                                                                                                     | packages/diagram/src/avoid/nudge.ts:111 (freeSpan)           |     2 |     2 | medium   |
| D12 | A diagonal segment can falsely fail the obstacle check in routing fixtures                                                                                                             | packages/diagram/src/avoid/avoidFixture.ts:104 (entersBox)   |     2 |     1 | low      |
| D13 | Drag preview routing ignores obstacles added during the drag and keeps avoiding removed ones                                                                                           | packages/diagram/src/avoid/dragIndex.ts:57 (frame)           |     3 |     1 | medium   |
| D14 | Changing only waypoint previews can leave the avoid follower's output stale                                                                                                            | packages/diagram/src/avoid/install.ts:108 (avoidFollower)    |     3 |     1 | medium   |
