# stroke.markers: saturation

Repeated blind reviews of the area `stroke.markers` (9 files, 800 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report stroke.markers` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.15 |    $0.07 |     0.1 |
|   2 | codex  |        8 |   7 |        9 |   8 |   1 |       16.0 |    7.0 |    64.0% | $0.31 |    $0.05 |     1.3 |
|   3 | codex  |       12 |   5 |       14 |   7 |   6 |       16.7 |    2.7 |    17.1% | $0.42 |    $0.06 |     2.4 |
|   4 | codex  |        7 |   2 |       16 |   8 |   3 |       24.0 |    8.0 |    22.1% | $0.29 |    $0.07 |     1.1 |
|   5 | codex  |        9 |   2 |       18 |   8 |   5 |       23.1 |    5.1 |    16.0% | $0.37 |    $0.09 |     1.9 |
|   6 | codex  |       10 |   1 |       19 |   6 |   6 |       21.5 |    2.5 |     8.9% | $0.35 |    $0.10 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       20 |       23.5 |    3.5 |    11.1% |       – |
| all sources | Chao2     |         7 |       20 |        6.0 |    3.5 |    11.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                          | where                                                     | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------|------:|------:|----------|
| D1  | Stroke-edge query ignores stroke.trim, reporting edges on trimmed-away sections and when nothing is drawn       | packages/stroke/src/strokeEdge.ts:72                      |     – |     0 | medium   |
| D2  | Stroke-edge query ignores stroke trim, so it reports edges on trimmed-away sections the stroke no longer paints | packages/stroke/src/strokeEdge.ts:71                      |     1 |     1 | –        |
| D3  | Stroke-edge query ignores dashes, so it reports edges inside dash gaps where nothing is painted                 | packages/stroke/src/strokeEdge.ts:71                      |     1 |     5 | medium   |
| D4  | Rect-shaped registered markers lose their geometry                                                              | packages/stroke/src/markerHeads.ts:55 (markerShape)       |     2 |     3 | medium   |
| D5  | Marker reach scales constant geometry as though it were proportional to size                                    | packages/stroke/src/markerHeads.ts:201 (measureUnitReach) |     2 |     5 | medium   |
| D6  | Marker placement discards a polygon's coordinate origin                                                         | packages/stroke/src/markerHeads.ts:55 (markerShape)       |     2 |     4 | medium   |
| D7  | A fixed-angle inset head can lose contact with its shaft                                                        | packages/stroke/src/markerHeads.ts:145 (markerPlacements) |     2 |     5 | medium   |
| D8  | Inward offsets cut grooves along interior contour edges                                                         | packages/stroke/src/offsetPath.ts:35 (offsetPath)         |     2 |     5 | medium   |
| D9  | Outer edge queries select the wrong side of a curved segment                                                    | packages/stroke/src/strokeEdge.ts:167 (inkedSide)         |     2 |     2 | medium   |
| D10 | Aligned edge queries can return an edge beyond the clipped fill                                                 | packages/stroke/src/strokeEdge.ts:79 (nearestStrokeEdge)  |     2 |     2 | medium   |
| D11 | A seated marker can extend outside the reach markerReach reports                                                | packages/stroke/src/markerHeads.ts:248 (markerReach)      |     3 |     2 | medium   |
| D12 | Marker overlap order changes when a view stretches                                                              | packages/stroke/src/markerHeads.ts:133 (markerPlacements) |     3 |     1 | low      |
| D13 | Repeated endpoint vertices bypass butt and square cap handling in the stroke-edge query                         | packages/stroke/src/strokeEdge.ts:101 (nearestStrokeEdge) |     3 |     2 | medium   |
| D14 | Round cap hit testing uses the wrong center for asymmetric widths                                               | packages/stroke/src/strokeEdge.ts:104 (nearestStrokeEdge) |     3 |     2 | medium   |
| D15 | An authored mid vertex coincident with the path's start or end loses its marker                                 | packages/stroke/src/markerSites.ts:108 (markerSites)      |     3 |     1 | low      |
| D16 | Asymmetric stroke edge queries can return the farther edge instead of the nearest one                           | packages/stroke/src/strokeEdge.ts:96 (nearestStrokeEdge)  |     4 |     1 | medium   |
| D17 | A self-crossing aligned stroke reports ink on the wrong side of a segment                                       | packages/stroke/src/strokeEdge.ts:82 (nearestStrokeEdge)  |     4 |     3 | medium   |
| D18 | Marker callbacks receive unresolved screen stroke widths                                                        | packages/stroke/src/markerHeads.ts:98 (markerHeads)       |     5 |     1 | medium   |
| D19 | A rounded authored corner can receive two mid markers                                                           | packages/stroke/src/markerSites.ts:105 (markerSites)      |     5 |     2 | medium   |
| D20 | Combined start and end marker insets can consume a short connector without either head noticing                 | packages/stroke/src/markerSites.ts:141 (seated)           |     6 |     1 | low      |
