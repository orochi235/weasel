# geom_3: saturation

Repeated blind reviews of the area `geom_3` (14 files, 1433 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: D5 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.54. `skulkr scour report geom_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $1.17 |    $0.58 |     2.0 |
|   2 | claude |        3 |   2 |        4 |   3 |   1 |        4.8 |    0.8 |    36.0% | $1.11 |    $0.57 |     2.0 |
|   3 | claude |        2 |   1 |        5 |   3 |   2 |        6.5 |    1.5 |    25.7% | $0.93 |    $0.64 |     2.4 |
|   4 | claude |        3 |   1 |        6 |   4 |   0 |       10.5 |    4.5 |    32.7% | $0.98 |    $0.70 |     3.3 |
|   5 | claude |        1 |   0 |        6 |   4 |   0 |       10.8 |    4.8 |    31.2% | $0.61 |    $0.80 |     1.7 |
|   6 | claude |        4 |   0 |        6 |   3 |   1 |        7.3 |    1.3 |    18.9% | $0.73 |    $0.92 |     2.2 |
|   7 | codex  |        1 |   1 |        7 |   4 |   1 |        9.6 |    2.6 |    24.6% | $0.02 |    $0.79 |     0.2 |
|   8 | codex  |       13 |   8 |       16 |  11 |   2 |       42.5 |   26.5 |    37.3% | $0.23 |    $0.36 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         2 |       13 |       29.5 |   16.5 |    73.5% |       – |
| all sources    | Chao2     |         9 |       16 |        8.0 |   14.8 |    32.1% |       – |
| claude × codex | Chapman   |         – |       16 |       23.5 |    7.5 |        – |       3 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                    | where                                                                                                                                                                                 | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Squared-distance overflow makes cubic nearest-point search return the wrong point when candidates all compare as infinity                 | packages/geom/src/nearest.ts:62                                                                                                                                                       |     8 |      0 |     1 | low      |
| D2  | pathIntersectsRect misses an open line that polygonIntersectsPath counts as a hit                                                         | packages/geom/src/pathHitTest.ts:248 (pathIntersectsRect)                                                                                                                             |     1 |      1 |     0 | low      |
| D3  | A lone trailing moveTo point counts as a hit in lasso tests but not in stroke tests                                                       | packages/geom/src/pathSubpaths.ts:47 (flatten, PATH_M case / final push)                                                                                                              |     1 |      5 |     0 | medium   |
| D4  | pathIntersectsPolygon and polygonIntersectsPath give different answers on whether a polygon meets an open line                            | packages/geom/src/pathHitTest.ts:285 (pathIntersectsPolygon)                                                                                                                          |     2 |      1 |     0 | medium   |
| D5  | flatSubpaths' per-path cache adds an entry for every distinct tolerance and never evicts, so it grows without bound                       | packages/geom/src/pathSubpaths.ts:19 (flatSubpaths)                                                                                                                                   |     2 |      4 |     1 | medium   |
| D6  | polygonContainsPath tests an open subpath's closing chord, so a lasso that encloses an unfilled open stroke misses it                     | packages/geom/src/pathHitTest.ts:316 (polygonContainsPath)                                                                                                                            |     3 |      1 |     1 | medium   |
| D7  | pathContainsRect, pathContainsPolygon and pathContainsPoint give different boundary answers for a RectPath and the identical polygon path | packages/geom/src/pathHitTest.ts:229 (pathContainsRect), :268 (pathContainsPolygon), :62 (pathContainsPoint)                                                                          |     4 |      2 |     1 | medium   |
| D8  | A zero-length rectangle stroke span can register a hit near a corner.                                                                     | packages/geom/src/outlineSegments.ts (someRectEdge), packages/geom/src/pathHitTest.ts (strokeHitTest)                                                                                 |     7 |      0 |     2 | low      |
| D9  | Whole-outline traversal visits closed contours before open contours that appear earlier in the path.                                      | packages/geom/src/outlineSegments.ts:73 (someFlatEdge)                                                                                                                                |     8 |      0 |     1 | medium   |
| D10 | Nearest-path queries can return a close command on a move-only contour.                                                                   | packages/geom/src/nearest.ts:161 (nearestOnPath)                                                                                                                                      |     8 |      0 |     1 | low      |
| D11 | Filled containment rejects regions that enclose a redundant contour under the nonzero fill rule.                                          | packages/geom/src/pathHitTest.ts:244 (pathContainsRect), packages/geom/src/pathHitTest.ts:280 (pathContainsPolygon)                                                                   |     8 |      0 |     1 | medium   |
| D12 | Filled overlap reports hits on contours whose fill cancels completely.                                                                    | packages/geom/src/pathHitTest.ts:248 (pathIntersectsRect), packages/geom/src/pathHitTest.ts:285 (pathIntersectsPolygon), packages/geom/src/pathHitTest.ts:340 (polygonIntersectsPath) |     8 |      0 |     1 | medium   |
| D13 | Segment projection produces NaN for a distant perpendicular probe of a tiny horizontal segment.                                           | packages/geom/src/points2.ts:52 (segmentT), packages/geom/src/points.ts:99 (segmentT)                                                                                                 |     8 |      0 |     1 | low      |
| D14 | Differentiating a polynomial with large finite coefficients can cause the solver to miss both roots.                                      | packages/geom/src/polyRoots.ts:17 (polynomialRoots01)                                                                                                                                 |     8 |      0 |     1 | low      |
| D15 | Trimmed outline traversal drops a nonempty curve span when both endpoints project to the same chord endpoint.                             | packages/geom/src/outlineSegments.ts:40 (someSegment)                                                                                                                                 |     8 |      0 |     1 | medium   |
| D16 | A lasso misses a stroke lying entirely on its right edge.                                                                                 | packages/geom/src/pathHitTest.ts:353 (polygonIntersectsPath)                                                                                                                          |     8 |      0 |     1 | medium   |
