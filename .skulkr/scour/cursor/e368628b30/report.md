# cursor: saturation

Repeated blind reviews of the area `cursor` (13 files, 1346 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.30, or 40 occasions have run.
Stopped: D27 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.12. `skulkr scour report cursor` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | claude |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.73 |    $0.44 |     1.8 |
|   3 | claude |        2 |   2 |        4 |   4 |   0 |        8.0 |    4.0 |    75.0% | $0.80 |    $0.42 |     3.6 |
|   4 | claude |        5 |   5 |        9 |   9 |   0 |       36.0 |   27.0 |    92.3% | $0.69 |    $0.26 |     3.0 |
|   5 | claude |        2 |   1 |       10 |   8 |   2 |       22.8 |   12.8 |    59.3% | $0.74 |    $0.31 |     3.3 |
|   6 | claude |        2 |   0 |       10 |   7 |   1 |       18.8 |    8.8 |    44.1% | $0.67 |    $0.38 |     2.8 |
|   7 | claude |        2 |   1 |       11 |   7 |   2 |       21.5 |   10.5 |    35.5% | $0.76 |    $0.41 |     3.1 |
|   8 | claude |        1 |   1 |       12 |   8 |   2 |       26.0 |   14.0 |    39.3% | $0.72 |    $0.44 |     3.0 |
|   9 | claude |        2 |   0 |       12 |   6 |   4 |       16.0 |    4.0 |    24.5% | $0.64 |    $0.49 |     2.5 |
|  10 | claude |        2 |   1 |       13 |   7 |   3 |       20.4 |    7.4 |    26.6% | $0.64 |    $0.50 |     2.4 |
|  11 | claude |        2 |   1 |       14 |   7 |   4 |       19.6 |    5.6 |    24.2% | $1.08 |    $0.54 |     3.9 |
|  12 | claude |        5 |   0 |       14 |   4 |   5 |       15.5 |    1.5 |    10.2% | $0.59 |    $0.59 |     2.6 |
|  13 | codex  |        1 |   1 |       15 |   5 |   5 |       17.3 |    2.3 |    13.0% | $0.14 |    $0.56 |     0.2 |
|  14 | codex  |        7 |   7 |       22 |  12 |   5 |       35.4 |   13.4 |    28.2% | $0.31 |    $0.39 |     1.4 |
|  15 | codex  |        6 |   1 |       23 |   8 |  10 |       26.0 |    3.0 |    14.8% | $0.28 |    $0.39 |     1.1 |
|  16 | codex  |        8 |   2 |       25 |   7 |  10 |       27.3 |    2.3 |    10.9% | $0.28 |    $0.37 |     1.6 |
|  17 | codex  |        7 |   1 |       26 |   8 |   8 |       29.8 |    3.8 |    11.7% | $0.29 |    $0.37 |     1.2 |
|  18 | codex  |        5 |   5 |       31 |  13 |   8 |       41.0 |   10.0 |    18.4% | $0.30 |    $0.32 |     1.2 |
|  19 | codex  |        6 |   2 |       33 |  11 |  12 |       37.8 |    4.8 |    13.6% | $0.34 |    $0.31 |     1.7 |
|  20 | codex  |        5 |   1 |       34 |  11 |  10 |       39.7 |    5.7 |    13.0% | $0.31 |    $0.31 |     1.2 |
|  21 | codex  |        7 |   5 |       39 |  15 |  11 |       48.7 |    9.7 |    16.6% | $0.32 |    $0.28 |     1.5 |
|  22 | codex  |        7 |   3 |       42 |  16 |  12 |       52.2 |   10.2 |    16.4% | $0.37 |    $0.27 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       16 |       22.4 |    6.4 |    21.3% |       – |
| all sources    | Chao2     |        22 |       42 |       22.0 |  112.0 |    72.7% |       – |
| codex × claude | Chapman   |         – |       42 |      154.0 |  112.0 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                            | where                                                                                  | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Equality check ignores fallback, so a fallback-only update is dropped: current().cursor.fallback stays stale and subscribers are not notified                                                     | packages/cursor/src/paintedCursorState.ts:63                                           |     1 |     1 |      2 | low      |
| D2  | brushRing draws a negative or NaN radius as the default 24px ring, and turns a negative world radius into a fixed-px CSS cursor                                                                   | packages/cursor/src/brushRing.ts:20 (brushRing)                                        |     2 |     0 |      2 | low      |
| D3  | The pencil glyph's detail line extends past the ink and halo, so it shows as an unhaloed white stub                                                                                               | packages/cursor/src/glyphs.ts:22 (GLYPHS.pencil)                                       |     3 |     0 |      2 | low      |
| D4  | bakeFallback rejects valid url(…) hotspots that use a + sign, an exponent, or no space after the closing paren                                                                                    | packages/cursor/src/bake.ts:40 (IMAGE_ENTRY / bakeFallback)                            |     3 |     0 |      4 | low      |
| D5  | The fit guards bound a zero-radius arc by a circle on its chord, so they refuse a turn the glyph could take                                                                                       | packages/cursor/src/types.ts:118 (walk)                                                |     4 |     0 |      2 | low      |
| D6  | The fit guards bound an arc whose ends meet by a full circle the browser never draws                                                                                                              | packages/cursor/src/types.ts:118 (walk)                                                |     4 |     0 |      1 | low      |
| D7  | A circular arc whose rx is written negative is refused as elliptical                                                                                                                              | packages/cursor/src/types.ts:115 (walk)                                                |     4 |     0 |      2 | low      |
| D8  | worldCursorPx returns Infinity for a finite world radius at a large zoom                                                                                                                          | packages/cursor/src/paint.ts:117 (worldCursorPx)                                       |     4 |     0 |      3 | low      |
| D9  | bakeFallback refuses a fallback with an image-set() entry, though that is a valid cursor value                                                                                                    | packages/cursor/src/bake.ts:39 (IMAGE_ENTRY / bakeFallback)                            |     4 |     0 |      4 | low      |
| D10 | A cursor sink overwrites another writer's painted override and, on release, clears it to null instead of restoring the earlier value                                                              | packages/cursor/src/cursorSink.ts:75 (createCursorSink → writePainted)                 |     5 |     1 |      4 | low      |
| D11 | bakeFallback refuses -webkit- prefixed cursor keyword aliases (e.g. -webkit-grab) that Chrome accepts                                                                                             | packages/cursor/src/bake.ts:35 (CURSOR_KEYWORDS / bakeFallback)                        |     7 |     0 |      1 | low      |
| D12 | A px-unit brushRing draws its ring line thicker as the radius grows, while the same ring in world units stays at chrome weight                                                                    | packages/cursor/src/brushRing.ts:21 (brushRing)                                        |     8 |     0 |      2 | medium   |
| D13 | bakeFallback refuses a valid url(…) fallback whose unquoted URL contains a CSS escape                                                                                                             | packages/cursor/src/bake.ts:40 (IMAGE_ENTRY, used by bakeFallback)                     |    10 |     0 |      1 | low      |
| D14 | Painted cursor state keeps a stale pointer position while inactive, so a reactivated painted cursor draws at the old pointer position                                                             | packages/cursor/src/paintedCursorState.ts:86 (setPointer), :101 (current)              |    11 |     0 |      1 | low      |
| D15 | A finite cursor size past Float32 range reaches the painted tier, its Float32Array transform goes infinite, and the cursor vanishes with the native cursor hidden instead of showing its fallback | packages/cursor/src/resolve.ts:94 / packages/core/src/canvas/paintedCursorLayer.ts:106 |    13 |     1 |      0 | low      |
| D16 | Small baked brush rings lose their outer halo at the image boundary                                                                                                                               | packages/cursor/src/bake.ts:124 (bakeCursor)                                           |    14 |     4 |      0 | medium   |
| D17 | World-unit brush rings throw for the documented NaN default radius                                                                                                                                | packages/cursor/src/brushRing.ts:21 (brushRing)                                        |    14 |     2 |      0 | low      |
| D18 | A CSS comment in a valid fallback makes cursor resolution throw                                                                                                                                   | packages/cursor/src/bake.ts:59 (bakeFallback)                                          |    14 |     2 |      0 | low      |
| D19 | An empty image-set() fallback is accepted and invalidates the entire baked cursor declaration                                                                                                     | packages/cursor/src/bake.ts:46 (bakeFallback)                                          |    14 |     4 |      0 | medium   |
| D20 | Fit checks reject short arcs whose painted sweep fits at every rotation                                                                                                                           | packages/cursor/src/types.ts:136 (walk)                                                |    14 |     2 |      0 | medium   |
| D21 | Releasing a cursor loses the original inline CSS priority (!important)                                                                                                                            | packages/cursor/src/cursorSink.ts:70 (giveBack)                                        |    14 |     3 |      0 | medium   |
| D22 | A mark on a glyph without a slot passes the public types and throws during resolution                                                                                                             | packages/cursor/src/resolve.ts:19 (CursorGlyphSpec)                                    |    14 |     4 |      0 | medium   |
| D23 | Adding a mark to a glyph that already has an overlay merges the mark's halo with that existing overlay                                                                                            | packages/cursor/src/mark.ts:64 (markedGlyph)                                           |    15 |     3 |      0 | low      |
| D24 | Clearing a painted override from inside a subscription can leave a ghost cursor                                                                                                                   | packages/cursor/src/cursorSink.ts:94 (createCursorSink)                                |    16 |     1 |      0 | medium   |
| D25 | A cursor spec that sets both a fixed size and a world radius has its fixed size silently discarded                                                                                                | packages/cursor/src/resolve.ts:91 (resolveCursor)                                      |    16 |     1 |      0 | low      |
| D26 | bakeFallback rejects a valid fallback whose image-set() contains nested functions                                                                                                                 | packages/cursor/src/bake.ts:46 (bakeFallback)                                          |    17 |     1 |      0 | low      |
| D27 | Fallback validation accepts an image-set() with an invalid resolution expression                                                                                                                  | packages/cursor/src/fallback.ts:69 (fallbackKeyword)                                   |    18 |     5 |      0 | medium   |
| D28 | Fallback validation rejects url(…) hotspots written as valid CSS math expressions                                                                                                                 | packages/cursor/src/fallback.ts:106 (fallbackKeyword)                                  |    18 |     3 |      0 | low      |
| D29 | A padded bake can exceed the native cursor image size cap                                                                                                                                         | packages/cursor/src/bake.ts:130 (bakeCursor)                                           |    18 |     3 |      0 | low      |
| D30 | Acquiring the base after a target change clears slots on the old store                                                                                                                            | packages/cursor/src/cursorSink.ts:95 (createCursorSink)                                |    18 |     2 |      0 | medium   |
| D31 | Rotation rejects a cursor whose glyph is drawn with an elliptical arc                                                                                                                             | packages/cursor/src/types.ts:119 (walk)                                                |    18 |     3 |      0 | medium   |
| D32 | A painted cursor disappears when a native override clears under a stationary pointer                                                                                                              | packages/cursor/src/paintedCursorState.ts:86 (createPaintedCursorState)                |    19 |     2 |      0 | medium   |
| D33 | Rotating a glyph can move its hotspot outside the baked image                                                                                                                                     | packages/cursor/src/bake.ts:143 (bakeCursor)                                           |    19 |     1 |      0 | low      |
| D34 | Uppercase hex escapes can invalidate an otherwise valid URL fallback                                                                                                                              | packages/cursor/src/fallback.ts:25 (scan)                                              |    20 |     1 |      0 | low      |
| D35 | CRLF after a hexadecimal escape is not consumed as one whitespace, so it can split a valid fallback keyword                                                                                       | packages/cursor/src/fallback.ts:3 (scan)                                               |    21 |     1 |      0 | low      |
| D36 | Mark placement can draw path segments the source path never drew                                                                                                                                  | packages/cursor/src/mark.ts:15 (placeCursorPath)                                       |    21 |     2 |      0 | low      |
| D37 | Mirroring an arc through the origin writes invalid arc radii                                                                                                                                      | packages/cursor/src/mark.ts:31 (placeCursorPath)                                       |    21 |     1 |      0 | low      |
| D38 | Fit checks continue reading a path after an error at which SVG drawing stops                                                                                                                      | packages/cursor/src/types.ts:95 (walk)                                                 |    21 |     1 |      0 | low      |
| D39 | Retargeting the painted sink during detachment can leave an old painted state active                                                                                                              | packages/cursor/src/cursorSink.ts:94 (writePainted)                                    |    21 |     2 |      0 | medium   |
| D40 | A failed image-set() resolution parse is treated as a missing resolution, so an invalid entry can be accepted                                                                                     | packages/cursor/src/fallback.ts:96 (imageSet)                                          |    22 |     1 |      0 | low      |
| D41 | A move-only subpath, which paints nothing, can fail the paint fit check                                                                                                                           | packages/cursor/src/types.ts:151 (walk)                                                |    22 |     1 |      0 | low      |
| D42 | Editing a reusable custom glyph leaves its cached rotation validation stale                                                                                                                       | packages/cursor/src/bake.ts:71 (rotationStep)                                          |    22 |     1 |      0 | low      |
