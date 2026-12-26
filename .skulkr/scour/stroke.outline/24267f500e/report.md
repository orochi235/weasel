# stroke.outline: saturation

Repeated blind reviews of the area `stroke.outline` (9 files, 938 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D19 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.36. `skulkr scour report stroke.outline` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $1.51 |    $0.76 |     4.5 |
|   2 | claude |        3 |   3 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $1.57 |    $0.62 |     5.2 |
|   3 | claude |        3 |   2 |        7 |   6 |   1 |       12.0 |    5.0 |    64.3% | $0.72 |    $0.54 |     2.2 |
|   4 | claude |        2 |   1 |        8 |   7 |   0 |       23.8 |   15.8 |    63.0% | $1.76 |    $0.70 |     5.1 |
|   5 | claude |        2 |   1 |        9 |   7 |   1 |       17.4 |    8.4 |    54.4% | $0.81 |    $0.71 |     2.6 |
|   6 | claude |        3 |   3 |       12 |  10 |   1 |       30.8 |   18.8 |    64.1% | $1.16 |    $0.63 |     4.0 |
|   7 | claude |        3 |   2 |       14 |  11 |   2 |       39.9 |   25.9 |    54.6% | $1.34 |    $0.63 |     4.3 |
|   8 | claude |        2 |   1 |       15 |  12 |   1 |       43.9 |   28.9 |    55.8% | $1.48 |    $0.69 |     4.6 |
|   9 | claude |        1 |   0 |       15 |  12 |   1 |       44.3 |   29.3 |    53.4% | $1.05 |    $0.76 |     3.6 |
|  10 | claude |        2 |   1 |       16 |  12 |   1 |       45.7 |   29.7 |    47.1% | $1.48 |    $0.81 |     3.6 |
|  11 | claude |        2 |   1 |       17 |  13 |   0 |       87.9 |   70.9 |    45.7% | $1.28 |    $0.83 |     3.7 |
|  12 | claude |        1 |   0 |       17 |  13 |   0 |       88.5 |   71.5 |    44.2% | $1.15 |    $0.90 |     3.7 |
|  13 | codex  |        0 |   0 |       17 |  13 |   0 |       89.0 |   72.0 |    44.2% | $0.01 |    $0.90 |     0.1 |
|  14 | codex  |       11 |  10 |       27 |  23 |   0 |      261.9 |  234.9 |    57.1% | $0.61 |    $0.59 |     4.4 |
|  15 | codex  |        5 |   2 |       29 |  23 |   2 |      152.4 |  123.4 |    50.5% | $0.34 |    $0.56 |     2.1 |
|  16 | codex  |        5 |   1 |       30 |  21 |   4 |       81.7 |   51.7 |    41.0% | $0.38 |    $0.56 |     2.4 |
|  17 | codex  |        7 |   1 |       31 |  20 |   4 |       78.1 |   47.1 |    34.2% | $0.46 |    $0.55 |     3.0 |
|  18 | codex  |        8 |   1 |       32 |  19 |   5 |       66.1 |   34.1 |    28.4% | $0.50 |    $0.55 |     3.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       16 |       18.9 |    2.9 |    11.8% |       – |
| all sources    | Chao2     |        19 |       33 |       18.0 |  119.0 |    78.3% |       – |
| claude × codex | Chapman   |         – |       32 |      152.0 |  120.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                         | where                                                                                                           | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Absolute 1e-9 segment tolerance makes short dashed paths with proportionally short patterns lose their gaps                                    | packages/stroke/src/tessellate/dash.ts:166                                                                      |     – |      0 |     0 | low      |
| D2  | Outlined built-in marker heads overshoot the anchor by half an outline width, unlike the filled heads                                          | packages/stroke/src/strokeMarkerShapes.ts:85 (BUILTIN_MARKERS)                                                  |     1 |      1 |     0 | low      |
| D3  | Circular marker geometry is always a 32-gon regardless of size or flatten tolerance                                                            | packages/stroke/src/strokeMarkerShapes.ts:46 (circlePoints)                                                     |     1 |      1 |     0 | low      |
| D4  | arrow-concave stops the line at the barbs, leaving an empty notch between line and head                                                        | packages/stroke/src/strokeMarkerShapes.ts:100 (BUILTIN_MARKERS, arrow-concave)                                  |     2 |      5 |     0 | medium   |
| D5  | A zero-length dash due exactly at a closed subpath's end is dropped when the start sat in a gap                                                | packages/stroke/src/tessellate/dash.ts:205-207 (splitForDash, tail handling)                                    |     2 |      3 |     0 | medium   |
| D6  | Module doc points to a path that does not exist                                                                                                | packages/stroke/src/strokeMarkerShapes.ts:10 (file header)                                                      |     2 |      1 |     0 | low      |
| D7  | The filled diamond's inset of 4 leaves two wedge-shaped holes where the line meets the diamond's back vertex                                   | packages/stroke/src/strokeMarkerShapes.ts:109 (BUILTIN_MARKERS, diamond)                                        |     3 |      1 |     0 | medium   |
| D8  | The filled circle's inset of 2 leaves small gaps beside its back point where the line meets the head                                           | packages/stroke/src/strokeMarkerShapes.ts:125 (BUILTIN_MARKERS, circle)                                         |     3 |      1 |     0 | low      |
| D9  | On a closed subpath, a dash that ends exactly at the start vertex is flushed as an open run, so the seam gets butt caps instead of a join      | packages/stroke/src/tessellate/dash.ts:173 (splitForDash)                                                       |     4 |      1 |     0 | medium   |
| D10 | strokeToPath throws on a null entry in vertexWidths instead of treating it as the stroke width like every other reader                         | packages/stroke/src/strokeToPath.ts:74 (outlineOf)                                                              |     5 |      1 |     0 | low      |
| D11 | A dash phase within float noise of a dash's end emits a near-zero dash that round or square caps paint as a stray dot                          | packages/stroke/src/tessellate/dash.ts:140 (splitForDash, phase walk)                                           |     6 |      1 |     0 | medium   |
| D12 | Hollow markers (triangle-hollow, diamond-hollow) show the ribbon's round or square cap inside the hollow                                       | packages/stroke/src/strokeMarkerShapes.ts:107 (BUILTIN_MARKERS triangle-hollow; diamond-hollow at 120)          |     6 |      5 |     4 | medium   |
| D13 | strokeToPath treats an infinite width as drawable and builds marker heads at infinite size                                                     | packages/stroke/src/strokeToPath.ts:61 (outlineOf)                                                              |     6 |      1 |     0 | low      |
| D14 | Open marker heads (arrow-open, crow-one, crow-many, crow-one-many) ignore the line's cap, so a round or square cap pokes out past the head     | packages/stroke/src/strokeMarkerShapes.ts:107 (BUILTIN_MARKERS: arrow-open, crow-one, crow-many, crow-one-many) |     7 |      3 |     0 | medium   |
| D15 | strokeToPath flattens an aligned stroke's ribbon and its marker heads differently, so heads on a curve miss the line's end                     | packages/stroke/src/strokeToPath.ts:69 (outlineOf)                                                              |     7 |      1 |     0 | low      |
| D16 | strokeToPath's inner/outer-aligned outline trims the line at a different marker inset than the renderer uses                                   | packages/stroke/src/strokeToPath.ts:64-73 (outlineOf)                                                           |     8 |      1 |     0 | low      |
| D17 | When a frame is given, flattenTolerance is applied in the frame's units rather than the path's, so curves are flattened at the wrong precision | packages/stroke/src/strokeToPath.ts:52 (strokeToPath)                                                           |    10 |      1 |     0 | medium   |
| D18 | expandPolyline throws when arc lengths are passed without an out.lengths array to write into                                                   | packages/stroke/src/tessellate/expandPolyline.ts:133 (expandPolyline → ownVertices)                             |    11 |      1 |     0 | low      |
| D19 | A ribbon-only metric stretches marker outlines that should stay in path units                                                                  | packages/stroke/src/strokeToPath.ts:115 (outlineOf)                                                             |    14 |      0 |     5 | medium   |
| D20 | Outlining a curved marker can return curve commands                                                                                            | packages/stroke/src/strokeToPath.ts:119 (outlineOf)                                                             |    14 |      0 |     2 | medium   |
| D21 | A nonuniform outline frame changes authored corner geometry                                                                                    | packages/stroke/src/strokeToPath.ts:73 (strokeToPath)                                                           |    14 |      0 |     2 | medium   |
| D22 | A dash that revisits a closed path's start can be joined across an initial gap                                                                 | packages/stroke/src/tessellate/dash.ts:315 (closeOut)                                                           |    14 |      0 |     4 | medium   |
| D23 | A square dash dot loses its orientation when a later dash reaches the seam                                                                     | packages/stroke/src/tessellate/dash.ts:316 (closeOut)                                                           |    14 |      0 |     2 | medium   |
| D24 | A start cap takes the color of a preceding zero-length segment                                                                                 | packages/stroke/src/tessellate/expandPolyline.ts:120 (expandPolyline)                                           |    14 |      0 |     2 | medium   |
| D25 | The ribbon-only metric measures a world marker's inset in the wrong space                                                                      | packages/stroke/src/strokeToPath.ts:104 (outlineOf)                                                             |    14 |      0 |     3 | medium   |
| D26 | The outline fills notches between overlapping round dash caps                                                                                  | packages/stroke/src/tessellate/dash.ts:280 (fills)                                                              |    14 |      0 |     4 | low      |
| D27 | Stroke flattening can accept a chord whose screen-metric cap points in the wrong direction                                                     | packages/stroke/src/tessellate/flattening.ts:21 (strokeFlattening)                                              |    14 |      0 |     1 | medium   |
| D28 | An aligned outline clips against a different boundary from the renderer                                                                        | packages/stroke/src/strokeToPath.ts:107 (outlineOf)                                                             |    14 |      0 |     1 | medium   |
| D29 | Marker entries accumulate under every key used with a shared drawing                                                                           | packages/stroke/src/strokeMarkers.ts:89 (markerFromDrawing)                                                     |    15 |      0 |     1 | low      |
| D30 | Square dots due at an interior dash boundary can inherit the next segment's direction                                                          | packages/stroke/src/tessellate/dash.ts:238 (dashRuns)                                                           |    15 |      0 |     1 | low      |
| D31 | Dotted strokes paint standalone move commands, so a subpath with only a move gets a dot                                                        | packages/stroke/src/tessellate/dash.ts:258 (dashRuns)                                                           |    16 |      0 |     2 | medium   |
| D32 | Reflecting a rect through a stroke frame moves its per-vertex widths to different corners                                                      | packages/stroke/src/strokeToPath.ts:73 (strokeToPath)                                                           |    17 |      0 |     1 | medium   |
| D33 | Stroke conversion discards the outline's local origin                                                                                          | packages/stroke/src/strokeToPath.ts:87 (outlineOf)                                                              |    18 |      0 |     1 | medium   |
