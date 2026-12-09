# core.canvas.nodeShapes.painters: saturation

Repeated blind reviews of the area `core.canvas.nodeShapes.painters` (6 files, 596 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (16.9%). `skulkr scour report core.canvas.nodeShapes.painters` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| claude      | Chao2     |        20 |        9 |       11.8 |    2.8 |    13.9% |       – |
| all sources | Chao2     |        22 |       10 |        1.0 |    4.8 |    16.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                         | where                                                                                                                                                     | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Marker-only derived part is pickable along its invisible line because inkCovers misses the marker-only branch                                  | packages/core/src/canvas/nodeShapes/derivedPainter.ts:167                                                                                                 |     1 |     1 | low      |
| D2  | A group's box border bounds use a uniform outset, disagreeing with kit:shape's measurement of the same rect when its stroke protrudes          | packages/core/src/canvas/nodeShapes/groupBoxPainter.ts:61 (groupBoxDrawnBounds)                                                                           |     – |     0 | –        |
| D3  | FRAMED pick cache keyed on pose identity picks against a stale outline when a pose buffer is mutated in place                                  | packages/core/src/canvas/nodeShapes/derivedPainter.ts:29 (framedPart)                                                                                     |     – |     0 | medium   |
| D4  | hasStroke duplicates strokeHasInk but omits its non-finite-dash test, so the two disagree on whether a stroke with a non-finite dash draws ink | packages/core/src/canvas/nodeShapes/nodePaint.ts:136 (hasStroke)                                                                                          |     – |     0 | low      |
| D5  | hasStroke and inkReach disagree on whether a stroke width has ink                                                                              | packages/core/src/canvas/nodeShapes/nodePaint.ts:143 (hasStroke)                                                                                          |     – |     0 | low      |
| D6  | kit:derived re-tessellates the stroke on every drawnBounds call                                                                                | packages/core/src/canvas/nodeShapes/derivedPainter.ts:47 (derivedDrawnBounds)                                                                             |     – |     0 | low      |
| D7  | A paint-less marked stroke's invisible line is grabbable by pick at the head's reach, because inkReach counts the line as ink.                 | packages/core/src/canvas/nodeShapes/nodePaint.ts:33 (inkReach)                                                                                            |     – |     0 | low      |
| D8  | kit:derived's ink reads the node's own paint for a path drawn in parts, so the pick index and area select disagree with what the parts paint   | packages/core/src/canvas/nodeShapes/derivedPainter.ts:116 (DERIVED_PAINTER.ink); packages/core/src/canvas/nodeShapes/pathPainter.ts:44 (PATH_PAINTER.ink) |     – |     0 | medium   |
| D9  | A group's drawn bounds omit the marker heads on its border.                                                                                    | packages/core/src/canvas/nodeShapes/groupBoxPainter.ts:62 (groupBoxDrawnBounds)                                                                           |     – |     0 | low      |
| D10 | hasStroke reports an infinite-width stroke as drawn, though the renderer refuses to draw it.                                                   | packages/core/src/canvas/nodeShapes/nodePaint.ts:140 (hasStroke)                                                                                          |     – |     0 | low      |
