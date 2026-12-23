# diagram.offPage: saturation

Repeated blind reviews of the area `diagram.offPage` (21 files, 2146 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.17. `skulkr scour report diagram.offPage` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        8 |   8 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $0.32 |    $0.05 |     1.6 |
|   3 | codex  |        9 |   4 |       13 |   8 |   5 |       17.3 |    4.3 |    27.4% | $0.38 |    $0.06 |     1.6 |
|   4 | codex  |        9 |   4 |       17 |  10 |   4 |       26.4 |    9.4 |    29.2% | $0.42 |    $0.07 |     2.0 |
|   5 | codex  |       13 |   3 |       20 |   9 |   5 |       26.5 |    6.5 |    17.6% | $0.52 |    $0.09 |     2.4 |
|   6 | codex  |       11 |   2 |       22 |  10 |   2 |       42.8 |   20.8 |    18.2% | $0.44 |    $0.10 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         7 |       23 |        6.0 |   25.9 |    19.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                       | where                                                                 | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | Allocating off-page references rescans the occupied prefix from A for each new reference, quadratic per split batch          | packages/diagram/src/offPage/split.ts:62                              |     – |     0 | low      |
| D2  | Text marks measured with the partial style but drawn with the resolved style, so allocated size disagrees with rendered text | packages/diagram/src/marks.ts:151                                     |     1 |     1 | –        |
| D3  | A replacement canvas never receives an unchanged controlled selection                                                        | packages/diagram/src/mirrorSelection.ts:37 (useMirroredSelection)     |     2 |     5 | medium   |
| D4  | Renaming a page replaces an off-page tag's authored paints                                                                   | packages/diagram/src/offPage/install.ts:94 (tagOps)                   |     2 |     5 | medium   |
| D5  | A node at a generated tag ID can be retexted or deleted                                                                      | packages/diagram/src/offPage/install.ts:79 (tagOps)                   |     2 |     4 | high     |
| D6  | Removing one dependency from a split connector leaves its tags and reference active                                          | packages/diagram/src/offPage/install.ts:135 (offPageOps)              |     2 |     4 | medium   |
| D7  | Following a stale tag can pass an undefined shape to a custom handler                                                        | packages/diagram/src/offPage/follow.ts:42 (offPageTargetOf)           |     2 |     3 | medium   |
| D8  | Rounded custom polygon outlines attach ports to corners outside the painted shape                                            | packages/diagram/src/onOutline.ts:47 (flattenRings)                   |     2 |     2 | medium   |
| D9  | An upward-sloping wire can cross its perimeter port label                                                                    | packages/diagram/src/portLabels.ts:40 (portLabelBox)                  |     2 |     4 | medium   |
| D10 | Hiding a split connector leaves its tags visible and clickable                                                               | packages/diagram/src/offPage/install.ts:86 (tagOps)                   |     2 |     1 | medium   |
| D11 | A custom follow handler is disabled when the host supplies no viewport or selection                                          | packages/diagram/src/offPage/follow.ts:82 (createFollowOffPageAction) |     3 |     1 | medium   |
| D12 | A legal polygon's implicit start disappears or shifts when flattening its outline                                            | packages/diagram/src/onOutline.ts:49 (flattenRings)                   |     3 |     1 | low      |
| D13 | Ports stay at their old screen positions when a container scrolls                                                            | packages/diagram/src/portLayer.ts:80 (sceneParticipants)              |     3 |     3 | medium   |
| D14 | The documented minimal participant scene throws when iterated                                                                | packages/diagram/src/portLayer.ts:69 (sceneParticipants)              |     3 |     3 | medium   |
| D15 | A duplicate controlled ID can leave an unrelated node selected                                                               | packages/diagram/src/mirrorSelection.ts:8 (agrees)                    |     4 |     1 | low      |
| D16 | Removing the connector trait leaves its generated off-page tags behind                                                       | packages/diagram/src/offPage/install.ts:60 (reached)                  |     4 |     1 | medium   |
| D17 | The outline ray can attach a port to an invisible closing segment                                                            | packages/diagram/src/onOutline.ts:41 (flattenRings)                   |     4 |     3 | medium   |
| D18 | A label drag can overwrite placement after its edge becomes locked                                                           | packages/diagram/src/moveLabelAction.ts:58 (commitLabelToScene)       |     4 |     3 | medium   |
| D19 | A locked connector can keep obsolete page links                                                                              | packages/diagram/src/offPage/install.ts:128 (offPageOps)              |     5 |     1 | medium   |
| D20 | Replacing an outline leaves cached ports on the old shape                                                                    | packages/diagram/src/portAffordance.ts:229 (createPortAffordance)     |     5 |     2 | medium   |
| D21 | A drawn mark keeps its old dimensions when its parent box resizes                                                            | packages/diagram/src/marks.ts:145 (markSpecs)                         |     5 |     1 | medium   |
| D22 | A dragged label commits against an old route after the edge moves mid-drag                                                   | packages/diagram/src/moveLabelAction.ts:100 (spotAt)                  |     6 |     1 | medium   |
| D23 | Off-page tags keep a connector's old layer after the connector changes layer                                                 | packages/diagram/src/offPage/install.ts:85 (tagOps)                   |     6 |     1 | medium   |
