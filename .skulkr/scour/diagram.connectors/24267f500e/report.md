# diagram.connectors: saturation

Repeated blind reviews of the area `diagram.connectors` (8 files, 1399 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report diagram.connectors` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| claude      | Chao2     |         9 |        6 |        8.7 |    2.7 |    20.5% |       – |
| all sources | Chao2     |        11 |        7 |        1.0 |    5.5 |    26.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                     | where                                                                                                                     | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Auto-placed unpositioned container members are laid out from the body origin ignoring positioned members, so they can overlap authored members                             | packages/diagram/src/dataContainerPlace.ts:106                                                                            |     1 |     1 | –        |
| D2  | A data node's own colors.header / colors.headerText are missing from ownStyle, so a theme change overwrites them                                                           | packages/diagram/src/dataColors.ts:7 (NODE_FIELDS / ownNodeStyle)                                                         |     – |     0 | medium   |
| D3  | A connect can glue to a body whose every port showsPort hides, so the edge routes to a hidden port                                                                         | packages/diagram/src/connectTargets.ts:189 (createResolver.landing), packages/diagram/src/connectTargets.ts:224 (portFor) |     – |     0 | low      |
| D4  | A pool with no box nested in a boxed container gets no lane boxes, so its lanes vanish and its members have no seat                                                        | packages/diagram/src/dataContainerPlace.ts:76 (placeContainers)                                                           |     – |     0 | medium   |
| D5  | clusterBoxes wraps a cluster's box around its members' bare boxes, while CLUSTER_DERIVE_POSE grows each member by its margin, so the box and the members' margins disagree | packages/diagram/src/dataClusters.ts:105 (clusterBoxes)                                                                   |     – |     0 | low      |
| D6  | A pool box too small for its unsized lanes lets the lanes stack past the box                                                                                               | packages/diagram/src/dataContainers.ts:139 (laneSizes)                                                                    |     – |     0 | low      |
| D7  | startFrom: 'body' starts a connect from a body with no ports, which landing refuses as a target                                                                            | packages/diagram/src/connect.ts:279 (createConnectAction › startEnd)                                                      |     – |     0 | medium   |
