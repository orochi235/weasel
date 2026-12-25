# diagram.connectors: saturation

Repeated blind reviews of the area `diagram.connectors` (9 files, 1399 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D8 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.32. `skulkr scour report diagram.connectors` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        7 |   7 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.32 |    $0.06 |     1.2 |
|   3 | codex  |        9 |   5 |       13 |   9 |   4 |       19.8 |    6.8 |    36.7% | $0.35 |    $0.06 |     1.4 |
|   4 | codex  |        7 |   1 |       14 |   7 |   4 |       18.6 |    4.6 |    21.1% | $0.36 |    $0.08 |     1.6 |
|   5 | codex  |        8 |   1 |       15 |   5 |   6 |       16.7 |    1.7 |     9.8% | $0.36 |    $0.10 |     1.6 |
|   6 | codex  |        6 |   1 |       16 |   6 |   4 |       19.8 |    3.8 |    12.5% | $0.46 |    $0.12 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       17.5 |    2.5 |     9.7% |       – |
| all sources | Chao2     |        16 |       22 |        6.0 |    9.5 |    16.7% |       – |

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
| D8  | Body connections can switch sides on release when ports are filtered                                                                                                       | packages/diagram/src/connectTargets.ts:204 (portFor)                                                                      |     2 |     5 | medium   |
| D9  | A deleted source can still be used to commit a connector                                                                                                                   | packages/diagram/src/connect.ts:313 (onEnd)                                                                               |     2 |     2 | medium   |
| D10 | An unknown router key can preview with a different router from the committed edge                                                                                          | packages/diagram/src/connect.ts:271 (createConnectAction)                                                                 |     2 |     4 | medium   |
| D11 | A body that cannot accept connectors masks a connectable body underneath                                                                                                   | packages/diagram/src/connectTargets.ts:156 (bodyEndAt)                                                                    |     2 |     4 | medium   |
| D12 | A refusal outlines the unrotated box of a rotated target                                                                                                                   | packages/diagram/src/connectTargets.ts:84 (refusalMarks)                                                                  |     2 |     1 | low      |
| D13 | Auto-placed members of boxed regions can overlap each other's outside labels                                                                                               | packages/diagram/src/dataContainerPlace.ts:30 (seedRows)                                                                  |     2 |     5 | medium   |
| D14 | A short explicit lane can grow its pool a second time after layout                                                                                                         | packages/diagram/src/dataContainers.ts:143 (laneSizes)                                                                    |     2 |     3 | medium   |
| D15 | Custom participant readers are dropped by the default connect commit                                                                                                       | packages/diagram/src/connect.ts:264 (createConnectAction)                                                                 |     3 |     3 | medium   |
| D16 | An allowed same-node body connection previews without its self-loop                                                                                                        | packages/diagram/src/connectTargets.ts:246 (preview)                                                                      |     3 |     2 | medium   |
| D17 | The ambient ports contribution silently accepts a body-start option it cannot route                                                                                        | packages/diagram/src/contribution.ts:67 (createDiagramPortsContribution)                                                  |     3 |     1 | low      |
| D18 | Minimum lane sizes can expand a pool even when its lanes fit                                                                                                               | packages/diagram/src/dataContainers.ts:141 (laneSizes)                                                                    |     3 |     2 | medium   |
| D19 | Hiding a participant's port affordances leaves those ports available as drop targets                                                                                       | packages/diagram/src/contribution.ts:65 (createDiagramPortsContribution)                                                  |     3 |     2 | medium   |
| D20 | Pool and plain container options accept fields that their role silently ignores                                                                                            | packages/diagram/src/dataContainers.ts:67 (resolveContainers)                                                             |     4 |     1 | low      |
| D21 | A fitted region inside a lane can begin over the lane header                                                                                                               | packages/diagram/src/dataContainerPlace.ts:126 (placeContainers)                                                          |     5 |     1 | medium   |
| D22 | Fitted containers can overlap their siblings after seeding                                                                                                                 | packages/diagram/src/dataContainerPlace.ts:126 (placeContainers)                                                          |     6 |     1 | medium   |
