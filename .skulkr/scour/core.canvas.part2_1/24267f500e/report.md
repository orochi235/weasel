# core.canvas.part2_1: saturation

Repeated blind reviews of the area `core.canvas.part2_1` (24 files, 2425 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (12.7%). The next defect should cost about $1.23. `skulkr scour report core.canvas.part2_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.23 |    $0.23 |     0.1 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.22 |    $0.45 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        2 |        2.0 |    0.0 |    16.7% |       – |
| claude      | Chao2     |        13 |       15 |       21.9 |    6.9 |    11.7% |       – |
| all sources | Chao2     |        16 |       17 |        2.0 |   11.5 |    12.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                            | where                                                                                                     | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A numeric component after a wildcard in a contribution requirement (e.g. core: '1.x.7') is silently dropped, so the range passes at 1.8.0 instead of being rejected as unreadable | packages/core/src/canvas/kitRequirements.ts:68                                                            |     – |     0 | low      |
| D2  | collapsedAbove is documented as the nearest collapsed ancestor but implemented as the outermost                                                                                   | packages/core/src/canvas/lod/lodState.ts:17 (LodState.collapsedAbove), :50 (createLodState)               |     – |     0 | –        |
| D3  | after: '' counts as an anchor in the both-anchors check but not in placement                                                                                                      | packages/core/src/canvas/layerOrder.ts:47 (composeOrderedLayers)                                          |     – |     0 | –        |
| D4  | The default registry's id-conflict check does not see the built-in shapes it already holds                                                                                        | packages/core/src/canvas/nodeShapeRegistry.ts:122 (createNodeShapes → register)                           |     – |     0 | –        |
| D5  | A scene layer's LOD record outlives the layer's walks, so stale picks answer rungOf/skips for nodes the view no longer draws that way                                             | packages/core/src/canvas/lod/lodState.ts:42 (createLodState find, begin/end)                              |     – |     0 | –        |
| D6  | Painted cursor averages signed view scales, so a mirrored view shrinks or hides a world-sized cursor                                                                              | packages/core/src/canvas/paintedCursorLayer.ts:86 (createPaintedCursorLayer draw)                         |     – |     0 | –        |
| D7  | The pick index rebuilds only when the scene or markers change, so it goes stale when painters or outside geometry change                                                          | packages/core/src/canvas/pickIndex/scenePickIndex.ts:113 (PickIndex.source → changesSince), :82 (current) |     – |     0 | –        |
| D8  | resetNodeShapesForTests leaves the memoized evaluation order still serving the painters it removed                                                                                | packages/core/src/canvas/nodeShapeRegistry.ts:113 (resetNodeShapesForTests)                               |     – |     0 | –        |
| D9  | clipboardFault names the wrong item when a parent chain runs into a loop the item is not part of                                                                                  | packages/core/src/canvas/pasteShape.ts:44 (clipboardFault)                                                |     – |     0 | –        |
| D10 | Under a zero-scale view a ladder sized Infinity picks the coarsest rung instead of the finest                                                                                     | packages/core/src/canvas/lod/lodWalk.ts:139 (createLodWalk pick)                                          |     – |     0 | –        |
| D11 | Non-finite sides/points in an insert preview's extras reach the polygon/star path builders as NaN                                                                                 | packages/core/src/canvas/insertPreviewExtent.ts:103 (extentOf, polygon / star cases)                      |     – |     0 | –        |
| D12 | satisfiesRange rejects an empty range as invalid, where npm reads it as '*'                                                                                                       | packages/core/src/canvas/kitRequirements.ts:139 (satisfiesRange)                                          |     – |     0 | –        |
| D13 | A node lod naming the same rung twice resolves prev to the first occurrence, breaking hysteresis                                                                                  | packages/core/src/canvas/lod/lodWalk.ts:136 (createLodWalk → pick)                                        |     – |     0 | –        |
| D14 | A group never reads its painter's ladder, so groups only ever get collapseBelowPx rungs                                                                                           | packages/core/src/canvas/lod/lodWalk.ts:127 (createLodWalk pick)                                          |     – |     0 | –        |
| D15 | A one-rung lod override is discarded by the fewer-than-two-rungs guard, so the configured box rung never applies and children are visited                                         | packages/core/src/canvas/lod/lodWalk.ts:135 (createLodWalk)                                               |     1 |     2 | low      |
| D16 | byCollapse caches a ladder for every distinct collapseBelowPx with no bound on its size                                                                                           | packages/core/src/canvas/lod/lodWalk.ts:59, :79 (collapseRungs)                                           |     – |     0 | –        |
| D17 | paintLodBox memoizes the box fill without keying on inherited, so an 'inherit' fill goes stale                                                                                    | packages/core/src/canvas/lod/lodBox.ts:33 (paintLodBox)                                                   |     – |     0 | –        |
