# editing.actions.insert: saturation

Repeated blind reviews of the area `editing.actions.insert` (14 files, 1018 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.44. `skulkr scour report editing.actions.insert` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.1 |
|   2 | claude |        5 |   4 |        6 |   5 |   1 |        8.5 |    2.5 |    51.0% | $1.55 |    $0.29 |     3.4 |
|   3 | claude |        2 |   1 |        7 |   6 |   0 |       17.0 |   10.0 |    55.6% | $0.96 |    $0.38 |     1.6 |
|   4 | claude |        4 |   1 |        8 |   5 |   2 |       12.7 |    4.7 |    30.4% | $0.81 |    $0.44 |     2.3 |
|   5 | claude |        5 |   2 |       10 |   6 |   2 |       17.2 |    7.2 |    28.6% | $0.80 |    $0.43 |     2.3 |
|   6 | claude |        1 |   1 |       11 |   7 |   2 |       21.2 |   10.2 |    33.1% | $0.79 |    $0.46 |     2.1 |
|   7 | claude |        3 |   1 |       12 |   6 |   3 |       17.1 |    5.1 |    22.4% | $0.91 |    $0.50 |     2.5 |
|   8 | claude |        4 |   2 |       14 |   7 |   4 |       19.4 |    5.4 |    22.3% | $1.27 |    $0.52 |     3.4 |
|   9 | claude |        4 |   0 |       14 |   6 |   3 |       19.3 |    5.3 |    17.2% | $0.71 |    $0.57 |     1.8 |
|  10 | codex  |        1 |   1 |       15 |   7 |   3 |       22.4 |    7.4 |    20.0% | $0.14 |    $0.54 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        1 |          – |      – |        – |       – |
| all sources    | Chao2     |        10 |       15 |       10.0 |   12.0 |    44.4% |       – |
| codex × claude | Chapman   |         – |       15 |       27.0 |   12.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                             | where                                                                                                                                      | first | codex | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A throwing insert-parent or snap hook during insert setup leaves the original selection cleared and never restored                                                                                 | packages/editing/src/actions/insert/session.ts:100 (beginInsert)                                                                           |     1 |     1 |      5 | low      |
| D2  | The Place action's positive-size gate accepts Infinity, so it builds an infinite end coordinate and passes it to the insert adapter                                                                | packages/editing/src/actions/insert/placeAction.ts:55                                                                                      |     1 |     1 |      0 | low      |
| D3  | insert.rotate reads only deltaY, so a Shift+wheel the browser/OS delivers as deltaX rotates nothing                                                                                                | packages/editing/src/actions/insert/rotateAction.ts:27 (insertRotateAction.run)                                                            |     2 |     0 |      3 | medium   |
| D4  | insert.rotate scales raw deltaY without deltaMode normalization, so line-mode wheels rotate only ~0.75° per notch                                                                                  | packages/editing/src/actions/insert/rotateAction.ts:9 (ROTATION_SENSITIVITY)                                                               |     2 |     0 |      1 | low      |
| D5  | A throwing behavior onCancel leaves the selection the press cleared unrestored                                                                                                                     | packages/editing/src/actions/insert/commit.ts:14 (cancelInsert), packages/editing/src/actions/insert/action.ts:106 (onEnd)                 |     2 |     0 |      4 | low      |
| D6  | placeAction leaks the click's event fields into a custom kind's extras                                                                                                                             | packages/editing/src/actions/insert/placeAction.ts:10 (CLICK_FIELDS), :72-73 (run)                                                         |     2 |     0 |      2 | low      |
| D7  | A behavior answering [] on release commits nothing, so the selection the press cleared is lost with no undo step to bring it back                                                                  | packages/editing/src/actions/insert/commit.ts:39 (commitInsert)                                                                            |     3 |     0 |      3 | medium   |
| D8  | Click-to-place a polygon or star comes out √2× the requested size and rotated 45°                                                                                                                  | packages/editing/src/actions/insert/placeAction.ts:72 (placeAction run)                                                                    |     4 |     0 |      3 | medium   |
| D9  | The insert preview's lands ignores a quantize rule that changes a node's data but leaves its pose alone, so the preview disagrees with what commits                                                | packages/editing/src/actions/insert/lands.ts:23 (insertLanding)                                                                            |     5 |     0 |      1 | low      |
| D10 | Click-to-place commits a pencil or other zero-extent node that has nothing to draw                                                                                                                 | packages/editing/src/actions/insert/placeAction.ts:76 (run)                                                                                |     5 |     0 |      2 | low      |
| D11 | A binding's minSize enlarges the drag box of a polygon or star drawn without a rotation param, and buildExtras then reads the shape's angle from that enlarged box, so the shape comes out rotated | packages/editing/src/actions/insert/shape.ts:69 (insertBox → reachMinimum); packages/editing/src/actions/insert/extras.ts:28 (buildExtras) |     6 |     0 |      2 | medium   |
| D12 | Click-to-place ignores a polygon or star's aspect, so the placed shape does not keep its requested proportions                                                                                     | packages/editing/src/actions/insert/placeAction.ts:74 (placeAction.run)                                                                    |     7 |     0 |      1 | medium   |
| D13 | When a behavior's onStart throws, the behaviors whose onStart already ran never get onCancel or onSettled                                                                                          | packages/editing/src/actions/insert/session.ts:132 (beginInsert)                                                                           |     8 |     0 |      1 | low      |
| D14 | A behavior's Op[] answer is dropped when the canvas has no scene, even though applyOps is available                                                                                                | packages/editing/src/actions/insert/commit.ts:36 (commitInsert)                                                                            |     8 |     0 |      1 | low      |
| D15 | Drag insertion commits the last move's frame instead of the release position, so the shape lands short of where the pointer was released                                                           | packages/editing/src/actions/insert/action.ts:123 (onEnd)                                                                                  |    10 |     1 |      0 | low      |
