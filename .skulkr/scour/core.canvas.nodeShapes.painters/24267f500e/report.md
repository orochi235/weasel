# core.canvas.nodeShapes.painters: saturation

Repeated blind reviews of the area `core.canvas.nodeShapes.painters` (6 files, 596 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.14. `skulkr scour report core.canvas.nodeShapes.painters` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |        2 |   2 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.26 |    $0.16 |     0.1 |
|   3 | codex  |        5 |   4 |        7 |   6 |   1 |       12.0 |    5.0 |    64.3% | $0.47 |    $0.13 |     1.6 |
|   4 | codex  |        5 |   3 |       10 |   7 |   3 |       16.1 |    6.1 |    41.9% | $0.44 |    $0.14 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        9 |       13.0 |    4.0 |    33.3% |       – |
| all sources | Chao2     |        25 |       19 |        4.0 |   14.5 |    26.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                        | where                                                                                                                                                     | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Marker-only derived part is pickable along its invisible line because inkCovers misses the marker-only branch                                                                 | packages/core/src/canvas/nodeShapes/derivedPainter.ts:167                                                                                                 |     1 |     1 | low      |
| D2  | A group's box border bounds use a uniform outset, disagreeing with kit:shape's measurement of the same rect when its stroke protrudes                                         | packages/core/src/canvas/nodeShapes/groupBoxPainter.ts:61 (groupBoxDrawnBounds)                                                                           |     – |     0 | –        |
| D3  | FRAMED pick cache keyed on pose identity picks against a stale outline when a pose buffer is mutated in place                                                                 | packages/core/src/canvas/nodeShapes/derivedPainter.ts:29 (framedPart)                                                                                     |     – |     0 | medium   |
| D4  | hasStroke duplicates strokeHasInk but omits its non-finite-dash test, so the two disagree on whether a stroke with a non-finite dash draws ink                                | packages/core/src/canvas/nodeShapes/nodePaint.ts:136 (hasStroke)                                                                                          |     – |     0 | low      |
| D5  | hasStroke and inkReach disagree on whether a stroke width has ink                                                                                                             | packages/core/src/canvas/nodeShapes/nodePaint.ts:143 (hasStroke)                                                                                          |     – |     0 | low      |
| D6  | kit:derived re-tessellates the stroke on every drawnBounds call                                                                                                               | packages/core/src/canvas/nodeShapes/derivedPainter.ts:47 (derivedDrawnBounds)                                                                             |     – |     0 | low      |
| D7  | A paint-less marked stroke's invisible line is grabbable by pick at the head's reach, because inkReach counts the line as ink.                                                | packages/core/src/canvas/nodeShapes/nodePaint.ts:33 (inkReach)                                                                                            |     – |     0 | low      |
| D8  | kit:derived's ink reads the node's own paint for a path drawn in parts, so the pick index and area select disagree with what the parts paint                                  | packages/core/src/canvas/nodeShapes/derivedPainter.ts:116 (DERIVED_PAINTER.ink); packages/core/src/canvas/nodeShapes/pathPainter.ts:44 (PATH_PAINTER.ink) |     – |     0 | medium   |
| D9  | A group's drawn bounds omit the marker heads on its border.                                                                                                                   | packages/core/src/canvas/nodeShapes/groupBoxPainter.ts:62 (groupBoxDrawnBounds)                                                                           |     – |     0 | low      |
| D10 | hasStroke reports an infinite-width stroke as drawn, though the renderer refuses to draw it.                                                                                  | packages/core/src/canvas/nodeShapes/nodePaint.ts:140 (hasStroke)                                                                                          |     – |     0 | low      |
| D11 | A derived path assembled from parts (pathFromParts) ignores a valid animated vertex-color override, because the parts branch returns without calling withAnimatedVertexColors | packages/core/src/canvas/nodeShapes/derivedPainter.ts:107                                                                                                 |     2 |     2 | medium   |
| D12 | A marker-only derived part is selectable along its invisible line, because partsCover passes the marker's reach to inkCovers without the resolved stroke                      | packages/core/src/canvas/nodeShapes/derivedPainter.ts:167 (partsCover)                                                                                    |     2 |     2 | medium   |
| D13 | A vertex-color override cannot remove authored vertex colors                                                                                                                  | packages/core/src/canvas/nodeShapes/nodePaint.ts:92 (withAnimatedVertexColors)                                                                            |     3 |     1 | low      |
| D14 | Stretched SVG images rasterize at their unstretched size                                                                                                                      | packages/core/src/canvas/nodeShapes/imagePainter.ts:32 (drawnSize)                                                                                        |     3 |     2 | medium   |
| D15 | A stretched path can miss clicks on its visible stroke                                                                                                                        | packages/core/src/canvas/nodeShapes/pathPainter.ts:48 (PATH_PAINTER.ink)                                                                                  |     3 |     1 | medium   |
| D16 | The tip of a miter join can be visible but unpickable                                                                                                                         | packages/core/src/canvas/nodeShapes/nodePaint.ts:35 (inkReach)                                                                                            |     3 |     1 | low      |
| D17 | A large arrowhead's reach is applied along the whole line, so the middle of a thin painted line can be grabbed from far away                                                  | packages/core/src/canvas/nodeShapes/nodePaint.ts:34 (inkReach)                                                                                            |     4 |     1 | medium   |
| D18 | Picking a stretched derived part uses its unstretched stroke width                                                                                                            | packages/core/src/canvas/nodeShapes/derivedPainter.ts:167 (partsCover)                                                                                    |     4 |     1 | medium   |
| D19 | A derived path with a zero-width stroke contributes a drawn box though it draws no ink                                                                                        | packages/core/src/canvas/nodeShapes/derivedPainter.ts:55 (derivedDrawnBounds)                                                                             |     4 |     1 | low      |
