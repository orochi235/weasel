# stroke.outline: saturation

Repeated blind reviews of the area `stroke.outline` (7 files, 938 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.87. `skulkr scour report stroke.outline` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         3 |        4 |        4.3 |    0.3 |    19.0% |       – |
| codex          | Chao2     |         1 |        0 |          – |      – |        – |       – |
| all sources    | Chao2     |        14 |       18 |       13.0 |   84.5 |    46.1% |       – |
| claude × codex | Chapman   |         – |       17 |       17.0 |    0.0 |        – |       0 |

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
| D12 | Hollow markers (triangle-hollow, diamond-hollow) show the ribbon's round or square cap inside the hollow                                       | packages/stroke/src/strokeMarkerShapes.ts:107 (BUILTIN_MARKERS triangle-hollow; diamond-hollow at 120)          |     6 |      5 |     0 | medium   |
| D13 | strokeToPath treats an infinite width as drawable and builds marker heads at infinite size                                                     | packages/stroke/src/strokeToPath.ts:61 (outlineOf)                                                              |     6 |      1 |     0 | low      |
| D14 | Open marker heads (arrow-open, crow-one, crow-many, crow-one-many) ignore the line's cap, so a round or square cap pokes out past the head     | packages/stroke/src/strokeMarkerShapes.ts:107 (BUILTIN_MARKERS: arrow-open, crow-one, crow-many, crow-one-many) |     7 |      3 |     0 | medium   |
| D15 | strokeToPath flattens an aligned stroke's ribbon and its marker heads differently, so heads on a curve miss the line's end                     | packages/stroke/src/strokeToPath.ts:69 (outlineOf)                                                              |     7 |      1 |     0 | low      |
| D16 | strokeToPath's inner/outer-aligned outline trims the line at a different marker inset than the renderer uses                                   | packages/stroke/src/strokeToPath.ts:64-73 (outlineOf)                                                           |     8 |      1 |     0 | low      |
| D17 | When a frame is given, flattenTolerance is applied in the frame's units rather than the path's, so curves are flattened at the wrong precision | packages/stroke/src/strokeToPath.ts:52 (strokeToPath)                                                           |    10 |      1 |     0 | medium   |
| D18 | expandPolyline throws when arc lengths are passed without an out.lengths array to write into                                                   | packages/stroke/src/tessellate/expandPolyline.ts:133 (expandPolyline → ownVertices)                             |    11 |      1 |     0 | low      |
