# cursor_2: saturation

Repeated blind reviews of the area `cursor_2` (10 files, 1103 lines) at the frozen commit
`b304d05907`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: the next defect would cost about $0.41, over the limit of $0.36 (4× the $0.09 going rate). The next defect should cost about $0.41. `skulkr ledger report cursor_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   2 |        3 |   3 |   0 |          – |      – |        – | $0.41 |    $0.14 |     1.5 |
|   2 | codex  |        3 |   2 |        5 |   4 |   1 |        6.5 |    1.5 |    44.4% | $0.38 |    $0.16 |     1.6 |
|   3 | codex  |        4 |   1 |        6 |   3 |   2 |        7.5 |    1.5 |    18.0% | $0.39 |    $0.20 |     1.7 |
|   4 | codex  |        4 |   2 |        8 |   4 |   3 |       10.0 |    2.0 |    19.0% | $0.42 |    $0.20 |     1.7 |
|   5 | codex  |        2 |   0 |        8 |   4 |   2 |       11.2 |    3.2 |    20.0% | $0.37 |    $0.25 |     1.5 |
|   6 | codex  |        2 |   0 |        8 |   4 |   1 |       10.5 |    2.5 |    20.2% | $0.39 |    $0.30 |     2.5 |
|   7 | codex  |        1 |   1 |        9 |   5 |   1 |       13.3 |    4.3 |    24.7% | $0.39 |    $0.31 |     2.2 |
|   8 | codex  |        2 |   1 |       10 |   5 |   2 |       15.5 |    5.5 |    21.4% | $0.44 |    $0.32 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        4 |        5.0 |    1.0 |    45.0% |       – |
| all sources | Chao2     |        41 |       34 |        8.0 |    9.6 |    19.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                            | where                                                                                                   | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Equality check ignores fallback, so a fallback-only update is dropped: current().cursor.fallback stays stale and subscribers are not notified                                                     | packages/cursor/src/paintedCursorState.ts:63                                                            |     – |     0 | low      |
| D2  | The pencil glyph's detail line extends past the ink and halo, so it shows as an unhaloed white stub                                                                                               | packages/cursor/src/glyphs.ts:22 (GLYPHS.pencil)                                                        |     – |     0 | low      |
| D3  | The fit guards bound a zero-radius arc by a circle on its chord, so they refuse a turn the glyph could take                                                                                       | packages/cursor/src/types.ts:118 (walk)                                                                 |     – |     0 | low      |
| D4  | The fit guards bound an arc whose ends meet by a full circle the browser never draws                                                                                                              | packages/cursor/src/types.ts:118 (walk)                                                                 |     – |     0 | low      |
| D5  | A circular arc whose rx is written negative is refused as elliptical                                                                                                                              | packages/cursor/src/types.ts:115 (walk)                                                                 |     – |     0 | low      |
| D6  | worldCursorPx returns Infinity for a finite world radius at a large zoom                                                                                                                          | packages/cursor/src/paint.ts:117 (worldCursorPx)                                                        |     – |     0 | low      |
| D7  | Painted cursor state keeps a stale pointer position while inactive, so a reactivated painted cursor draws at the old pointer position                                                             | packages/cursor/src/paintedCursorState.ts:86 (setPointer), :101 (current)                               |     – |     0 | low      |
| D8  | A finite cursor size past Float32 range reaches the painted tier, its Float32Array transform goes infinite, and the cursor vanishes with the native cursor hidden instead of showing its fallback | packages/cursor/src/resolve.ts:94 / packages/core/src/canvas/paintedCursorLayer.ts:106                  |     – |     0 | low      |
| D9  | Fit checks reject short arcs whose painted sweep fits at every rotation                                                                                                                           | packages/cursor/src/types.ts:136 (walk)                                                                 |     – |     0 | medium   |
| D10 | A mark on a glyph without a slot passes the public types and throws during resolution                                                                                                             | packages/cursor/src/resolve.ts:19 (CursorGlyphSpec)                                                     |     – |     0 | medium   |
| D11 | Adding a mark to a glyph that already has an overlay merges the mark's halo with that existing overlay                                                                                            | packages/cursor/src/mark.ts:64 (markedGlyph)                                                            |     – |     0 | low      |
| D12 | A cursor spec that sets both a fixed size and a world radius has its fixed size silently discarded                                                                                                | packages/cursor/src/resolve.ts:91 (resolveCursor)                                                       |     – |     0 | low      |
| D13 | Rotation rejects a cursor whose glyph is drawn with an elliptical arc                                                                                                                             | packages/cursor/src/types.ts:119 (walk)                                                                 |     – |     0 | medium   |
| D14 | A painted cursor disappears when a native override clears under a stationary pointer                                                                                                              | packages/cursor/src/paintedCursorState.ts:86 (createPaintedCursorState)                                 |     – |     0 | medium   |
| D15 | Mark placement can draw path segments the source path never drew                                                                                                                                  | packages/cursor/src/mark.ts:15 (placeCursorPath)                                                        |     – |     0 | low      |
| D16 | Mirroring an arc through the origin writes invalid arc radii                                                                                                                                      | packages/cursor/src/mark.ts:31 (placeCursorPath)                                                        |     – |     0 | low      |
| D17 | Fit checks continue reading a path after an error at which SVG drawing stops                                                                                                                      | packages/cursor/src/types.ts:95 (walk)                                                                  |     – |     0 | low      |
| D18 | A move-only subpath, which paints nothing, can fail the paint fit check                                                                                                                           | packages/cursor/src/types.ts:151 (walk)                                                                 |     – |     0 | low      |
| D19 | An upright bake accepts a noncircular arc that is outside the cursor path dialect                                                                                                                 | packages/cursor/src/path.ts:26 (readCursorPath)                                                         |     – |     0 | low      |
| D20 | An arc that SVG omits (its ends meet) can still make a glyph fail rotation validation                                                                                                             | packages/cursor/src/types.ts:137 (walk)                                                                 |     – |     0 | low      |
| D21 | Reusing a lazy pointer reader can leave the painted cursor at its old position                                                                                                                    | packages/cursor/src/paintedCursorState.ts:111 (setPointerFrom)                                          |     – |     0 | medium   |
| D22 | The painted draw operations retain arcs that the baked cursor removes, so the two tiers draw differently                                                                                          | packages/cursor/src/paint.ts:69 (cursorPaintOps)                                                        |     – |     0 | low      |
| D23 | A fractional property-test run count silently enables the deep run                                                                                                                                | packages/cursor/src/pbt.fixture.ts:11 (runs)                                                            |     1 |     1 | low      |
| D24 | A zero-width detail, which paints nothing, still counts in the fit checks and can force padding or reject a rotation                                                                              | packages/cursor/src/types.ts:188 (cursorOverflow), packages/cursor/src/types.ts:218 (rotationFitsInBox) |     – |     0 | low      |
| D25 | A form feed in an authored path is accepted and written into the baked SVG, making it unreadable                                                                                                  | packages/cursor/src/path.ts:23 (readCursorPath), packages/cursor/src/bake.ts:108 (renderOp)             |     – |     0 | low      |
| D26 | The documented bake cache limit cannot be imported from the cursor package                                                                                                                        | packages/cursor/src/index.ts:3 (registry exports)                                                       |     1 |     2 | low      |
| D27 | Editing an authored path in place leaves its old geometry in the paint                                                                                                                            | packages/cursor/src/paint.ts:65 (drawn)                                                                 |     1 |     6 | medium   |
| D28 | Form-feed whitespace in an authored path reaches the painted path unnormalized                                                                                                                    | packages/cursor/src/path.ts:84 (drawnCursorPath)                                                        |     2 |     3 | low      |
| D29 | A property-test run count below the baseline disables reproducible seeding                                                                                                                        | packages/cursor/src/pbt.fixture.ts:11 (runs)                                                            |     2 |     1 | low      |
| D30 | Mark placement can erase a nearly full circular arc                                                                                                                                               | packages/cursor/src/mark.ts:29 (placeCursorPath)                                                        |     3 |     3 | low      |
| D31 | The default cursor options types reject marks for glyphs that support them                                                                                                                        | packages/cursor/src/registry.ts:18 (CursorGlyphOptions)                                                 |     4 |     1 | low      |
| D32 | Reusing a painted cursor object edited in place can leave the canvas showing its previous size                                                                                                    | packages/cursor/src/paintedCursorState.ts:115 (createPaintedCursorState)                                |     4 |     1 | medium   |
| D33 | A lazy pointer read in current() can return a frame for a cursor that was cleared during the read                                                                                                 | packages/cursor/src/paintedCursorState.ts:153 (current)                                                 |     7 |     2 | low      |
| D34 | The subscribe contract promises a notification for fallback changes, but the state deliberately skips notifying on a fallback-only change                                                         | packages/cursor/src/paintedCursorState.ts:65 (PaintedCursorState.subscribe)                             |     8 |     1 | low      |
