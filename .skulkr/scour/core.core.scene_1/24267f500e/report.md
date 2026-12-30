# core.core.scene_1: saturation

Repeated blind reviews of the area `core.core.scene_1` (32 files, 2209 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D35 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.45. `skulkr ledger report core.core.scene_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.2 |
|   2 | claude |        4 |   4 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $1.38 |    $0.32 |     2.1 |
|   3 | claude |        3 |   2 |        7 |   6 |   1 |       12.0 |    5.0 |    64.3% | $1.02 |    $0.37 |     2.5 |
|   4 | claude |        2 |   0 |        7 |   5 |   1 |       10.8 |    3.8 |    44.1% | $0.91 |    $0.50 |     2.1 |
|   5 | claude |        2 |   0 |        7 |   4 |   2 |       10.2 |    3.2 |    26.7% | $1.19 |    $0.67 |     2.7 |
|   6 | claude |        1 |   0 |        7 |   4 |   2 |       10.3 |    3.3 |    25.6% | $0.73 |    $0.78 |     1.8 |
|   7 | codex  |        1 |   1 |        8 |   5 |   2 |       13.4 |    5.4 |    31.5% | $0.22 |    $0.71 |     0.2 |
|   8 | codex  |        6 |   6 |       14 |  11 |   2 |       40.5 |   26.5 |    52.3% | $0.03 |    $0.41 |     0.4 |
|   9 | codex  |       16 |   6 |       22 |  11 |  10 |       27.4 |    5.4 |    24.9% | $0.43 |    $0.28 |     3.1 |
|  10 | codex  |       14 |   3 |       25 |   8 |  10 |       27.9 |    2.9 |    12.3% | $0.30 |    $0.26 |     2.2 |
|  11 | codex  |       14 |   1 |       26 |   6 |   8 |       28.0 |    2.0 |     7.3% | $0.28 |    $0.26 |     2.1 |
|  12 | codex  |       16 |   1 |       27 |   4 |   9 |       27.8 |    0.8 |     3.5% | $0.34 |    $0.26 |     2.8 |
|  13 | codex  |        4 |   4 |       31 |   8 |   9 |       34.3 |    3.3 |     7.9% | $0.34 |    $0.24 |     1.3 |
|  14 | codex  |        3 |   0 |       31 |   5 |  12 |       32.0 |    1.0 |     4.1% | $0.42 |    $0.25 |     1.7 |
|  15 | codex  |        4 |   1 |       32 |   6 |   9 |       33.9 |    1.9 |     5.4% | $0.42 |    $0.26 |     1.7 |
|  16 | codex  |        5 |   2 |       34 |   8 |   9 |       37.3 |    3.3 |     7.2% | $0.50 |    $0.26 |     2.3 |
|  17 | codex  |        6 |   6 |       40 |  14 |   9 |       50.2 |   10.2 |    12.6% | $0.65 |    $0.23 |     3.5 |
|  18 | codex  |        8 |   4 |       44 |  14 |  13 |       51.1 |    7.1 |    11.4% | $0.61 |    $0.23 |     3.8 |
|  19 | codex  |        9 |   2 |       46 |  13 |  12 |       52.7 |    6.7 |     9.8% | $0.71 |    $0.23 |     5.2 |
|  20 | codex  |        9 |   2 |       48 |  14 |  11 |       56.5 |    8.5 |    10.0% | $0.64 |    $0.24 |     3.3 |
|  21 | codex  |       10 |   0 |       48 |  11 |  12 |       52.8 |    4.8 |     7.1% | $0.66 |    $0.25 |     3.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       14 |       15.2 |    1.2 |     4.8% |       – |
| all sources    | Chao2     |        22 |       48 |       21.0 |   56.0 |    53.8% |       – |
| codex × claude | Chapman   |         – |       48 |      104.0 |   56.0 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                    | where                                                                                | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A second read of dependency children replaces the child record holding the first read's path dependency, so the memo serves an obsolete derivation when that path changes | packages/core/src/core/scene/depMemo.ts:74                                           |     9 |     4 |      0 | medium   |
| D2  | Joining a nested edit's log to the outer rollback log spreads it as call arguments, so a large edit can exceed the argument limit and fail after its mutations ran        | packages/core/src/core/scene/appliedLog.ts:54                                        |     9 |     4 |      0 | low      |
| D3  | Module-wide resolving set keyed only by node ID treats a cross-scene read of a same-ID node as a cycle and returns null                                                   | packages/core/src/core/scene/derivedPath.ts:61 (resolveDerivedPath)                  |     1 |     5 |      0 | medium   |
| D4  | memoizeCompose answers a stale world pose when a pose override is mutated in place                                                                                        | packages/core/src/core/scene/composeFrame.ts:181 (memoized / memoizeCompose)         |     2 |     0 |      5 | medium   |
| D5  | sceneDependentsOf answers nodes that do not derive from the given id                                                                                                      | packages/core/src/core/scene/dependents.ts:17 (sceneDependentsOf)                    |     2 |     2 |      1 | medium   |
| D6  | An edit pass reports a node as added, posed or data-changed after the same edit removed it                                                                                | packages/core/src/core/scene/editPass.ts:153 (noteInto / snapshot)                   |     2 |     0 |      1 | low      |
| D7  | SceneArrivalRefused raised over departures or resizes only carries no arrivals and a malformed message                                                                    | packages/core/src/core/scene/arrivalWindow.ts:151 (settle)                           |     2 |     0 |      2 | low      |
| D8  | carryPathBy keeps one carried copy per path, so two readers in different frames re-derive on every frame                                                                  | packages/core/src/core/scene/depFrame.ts:97 (carryPathBy)                            |     3 |     0 |      2 | medium   |
| D9  | pathFromParts joins parts under nonzero fill without matching their winding, so overlapping parts of opposite direction cancel                                            | packages/core/src/core/scene/derivedParts.ts:68 (concatPaths)                        |     3 |     2 |      1 | medium   |
| D10 | An undefined children read is recorded the same as no read, so the memo skips the children check and serves a result built on their absence once children appear          | packages/core/src/core/scene/depMemo.ts:77                                           |     7 |     1 |      0 | –        |
| D11 | Arrival settlement can roll back an applyBatch edit when the caller's adapter lacks the pose setters required by the internal arrangement.                                | packages/core/src/core/scene/arrivalWindow.ts:158                                    |     8 |     2 |      0 | medium   |
| D12 | A stale remover clears a newer installation of the same arrival handler function.                                                                                         | packages/core/src/core/scene/arrivalWindow.ts:163                                    |     8 |     5 |      0 | low      |
| D13 | Layout moves leave a nested container's descendants stationary under identity pose composition.                                                                           | packages/core/src/core/scene/carryDescendants.ts:52                                  |     8 |     5 |      0 | medium   |
| D14 | Edit-pass operations can leave reversible external effects in place after undo.                                                                                           | packages/core/src/core/scene/editPass.ts:131                                         |     8 |     5 |      0 | medium   |
| D15 | Edit passes can report pose changes from a rolled-back inner batch.                                                                                                       | packages/core/src/core/scene/editPass.ts:157                                         |     8 |     5 |      0 | medium   |
| D16 | An even-odd part can make a separate open outline disappear from the combined path used by downstream derivations.                                                        | packages/core/src/core/scene/derivedParts.ts:69                                      |     8 |     4 |      0 | medium   |
| D17 | Children that leave and rejoin retain an obsolete arrival position                                                                                                        | packages/core/src/core/scene/arrivalWindow.ts:176 (noteDeparture)                    |     9 |     4 |      0 | medium   |
| D18 | A child-frame lookup treats an envelope's pose as its children's frame                                                                                                    | packages/core/src/core/scene/composeFrame.ts:116 (composeChildFrame)                 |     9 |     2 |      0 | medium   |
| D19 | A nested edit from a scene subscriber can erase the original reflow notification                                                                                          | packages/core/src/core/scene/arrivalWindow.ts:112 (open)                             |     9 |     3 |      0 | medium   |
| D20 | A boolean group with one multipart operand can paint in the operand's colors                                                                                              | packages/core/src/core/scene/booleanOfChildren.ts:59 (booleanOfChildren)             |     9 |     2 |      0 | medium   |
| D21 | Rebasing a singular dependency's path applies its surviving scale twice                                                                                                   | packages/core/src/core/scene/depFrame.ts:73 (carryDepPath)                           |     9 |     4 |      0 | medium   |
| D22 | Binding an op snapshots its arguments before the op decides what to write                                                                                                 | packages/core/src/core/scene/boundOps.ts:14 (bindOpToAdapter)                        |     9 |     2 |      0 | medium   |
| D23 | A clipped group contributes invisible geometry to a boolean result                                                                                                        | packages/core/src/core/scene/booleanOfChildren.ts:32 (operandOf)                     |    10 |     2 |      0 | medium   |
| D24 | Reversible external effects from edit-pass operations survive a refused batch                                                                                             | packages/core/src/core/scene/editPass.ts:131 (run)                                   |    10 |     1 |      0 | medium   |
| D25 | A caught rollback still triggers layout for the reverted container                                                                                                        | packages/core/src/core/scene/arrivalWindow.ts:172 (noteArrival)                      |    10 |     2 |      0 | medium   |
| D26 | Closing an arrival window retains the last edit's tracking collections                                                                                                    | packages/core/src/core/scene/arrivalWindow.ts:147 (abandon)                          |    11 |     2 |      0 | low      |
| D27 | A subtract group drops its sole open operand.                                                                                                                             | packages/core/src/core/scene/booleanOfChildren.ts:59 (booleanOfChildren)             |    12 |     1 |      0 | low      |
| D28 | A rolled-back nested edit can supply the starting pose for a replacement container                                                                                        | packages/core/src/core/scene/arrivalWindow.ts:262 (createArrivalWindow)              |    13 |     4 |      0 | medium   |
| D29 | A failed nested edit leaves later edit passes reading a discarded summary                                                                                                 | packages/core/src/core/scene/editPass.ts:188 (run)                                   |    13 |     4 |      0 | medium   |
| D30 | Intersection drops a group operand when its clip hides all its contents                                                                                                   | packages/core/src/core/scene/booleanOfChildren.ts:57 (outlinesOf)                    |    13 |     1 |      0 | medium   |
| D31 | A compound derived path loses the individual parts' open-fill policies                                                                                                    | packages/core/src/core/scene/derivedParts.ts:74 (concatPaths)                        |    13 |     4 |      0 | medium   |
| D32 | Custom arrival handlers miss pose edits in containers without declared layouts                                                                                            | packages/core/src/core/scene/arrivalTypes.ts:7 (SceneArrivalHandler)                 |    15 |     1 |      0 | medium   |
| D33 | Changing an operand group's clip leaves a cached boolean outline stale                                                                                                    | packages/core/src/core/scene/declaredFieldSetters.ts:60 (createDeclaredFieldSetters) |    16 |     1 |      0 | medium   |
| D34 | A failed untracked move drops a successful arrival from the outer edit                                                                                                    | packages/core/src/core/scene/arrivalWindow.ts:247 (noteDeparture)                    |    16 |     1 |      0 | medium   |
| D35 | Child versions retain deleted container IDs                                                                                                                               | packages/core/src/core/scene/childrenVersions.ts:117 (catchUp)                       |    17 |     5 |      0 | medium   |
| D36 | A failed nested batch can erase or replace a resize anchor seen by edit passes                                                                                            | packages/core/src/core/scene/editPass.ts:152 (refill)                                |    17 |     5 |      0 | medium   |
| D37 | A self-crossing part can cut a hole in the combined derived outline                                                                                                       | packages/core/src/core/scene/derivedParts.ts:98 (windingOf)                          |    17 |     5 |      0 | medium   |
| D38 | A nested arrival handler sees old poses for containers deferred to the enclosing edit                                                                                     | packages/core/src/core/scene/arrivalWindow.ts:276 (carveOut)                         |    17 |     4 |      0 | low      |
| D39 | setPageRun accepts a nested group that page lookup cannot find                                                                                                            | packages/core/src/core/scene/declaredFieldSetters.ts:80 (set)                        |    17 |     4 |      0 | medium   |
| D40 | A painted structural group's own outline disappears when used as a boolean operand                                                                                        | packages/core/src/core/scene/booleanOfChildren.ts:70 (operandOf)                     |    17 |     3 |      0 | medium   |
| D41 | A child that leaves and returns within a nested edit loses its final arrival order when the nested window merges into the outer one                                       | packages/core/src/core/scene/arrivalWindow.ts:282 (mergeIn)                          |    18 |     2 |      0 | medium   |
| D42 | Boolean operands turn an already turned path override a second time                                                                                                       | packages/core/src/core/scene/booleanOfChildren.ts:72 (operandOf)                     |    18 |     3 |      0 | medium   |
| D43 | Deleting a group can leave its own child-list version unchanged                                                                                                           | packages/core/src/core/scene/childrenVersions.ts:112 (catchUp)                       |    18 |     1 |      0 | low      |
| D44 | Reflow reports a move when an arrival handler returns the unchanged pose                                                                                                  | packages/core/src/core/scene/arrivalWindow.ts:238 (settle)                           |    18 |     4 |      0 | low      |
| D45 | A group used as a boolean operand loses the visible descendants of a non-consuming mark                                                                                   | packages/core/src/core/scene/booleanOfChildren.ts:72 (operandOf)                     |    19 |     1 |      0 | medium   |
| D46 | A departure strategy sees two different child lists for the same container                                                                                                | packages/core/src/core/scene/departedPoses.ts:95 (editedSource)                      |    19 |     1 |      0 | medium   |
| D47 | A group used as a boolean operand omits the copies of its visible children from the boolean result                                                                        | packages/core/src/core/scene/booleanOfChildren.ts:73 (operandOf)                     |    20 |     2 |      0 | medium   |
| D48 | Departure preview chooses the measurement frame from the pre-edit parent                                                                                                  | packages/core/src/core/scene/departedPoses.ts:61 (departureFrame)                    |    20 |     2 |      0 | medium   |
