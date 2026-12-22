# pdf.text: saturation

Repeated blind reviews of the area `pdf.text` (6 files, 815 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D28 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr scour report pdf.text` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       14 |  13 |       14 |  13 |   1 |       33.5 |   19.5 |    75.1% | $0.34 |    $0.03 |     2.3 |
|   3 | codex  |       12 |   1 |       15 |   4 |  10 |       15.5 |    0.5 |     4.2% | $0.35 |    $0.05 |     2.4 |
|   4 | codex  |       18 |   6 |       21 |   8 |   3 |       29.0 |    8.0 |    14.2% | $0.52 |    $0.06 |     2.9 |
|   5 | codex  |       14 |   1 |       22 |   6 |   4 |       25.6 |    3.6 |     7.5% | $0.33 |    $0.07 |     2.5 |
|   6 | codex  |       10 |  10 |       32 |  16 |   4 |       58.7 |   26.7 |    20.8% | $0.41 |    $0.06 |     1.9 |
|   7 | codex  |       10 |   2 |       34 |  11 |  11 |       38.7 |    4.7 |    10.4% | $0.43 |    $0.07 |     2.0 |
|   8 | codex  |        9 |   4 |       38 |  13 |  10 |       45.4 |    7.4 |    12.1% | $0.40 |    $0.07 |     1.8 |
|   9 | codex  |       10 |   1 |       39 |  11 |  10 |       44.4 |    5.4 |     9.1% | $0.39 |    $0.08 |     1.7 |
|  10 | codex  |        9 |   1 |       40 |  11 |   9 |       46.0 |    6.1 |     8.7% | $0.40 |    $0.09 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       18 |       20.0 |    2.0 |     7.1% |       – |
| all sources | Chao2     |        11 |       40 |       10.0 |    6.1 |     8.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                        | where                                                | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------|------------------------------------------------------|------:|------:|----------|
| D1  | PDF export can emit a solid shaft for a stroke with markers that remains dashed in the scene. | packages/pdf/src/strokeOps.ts:66                     |     1 |     5 | low      |
| D2  | The shaft paint shows through a marker's custom outline.                                      | packages/pdf/src/strokeOps.ts:116 (writeStroke)      |     2 |     4 | medium   |
| D3  | Non-native strokes can paint a translucent marker fill twice.                                 | packages/pdf/src/strokeOps.ts:115 (writeStroke)      |     2 |     2 | medium   |
| D4  | Native text strokes ignore the trim window.                                                   | packages/pdf/src/textSegment.ts:258 (writeSegment)   |     2 |     4 | medium   |
| D5  | BCP 47 tags that differ only in case prevent document language inference.                     | packages/pdf/src/writePdf.ts:142 (writePages)        |     2 |     3 | low      |
| D6  | Trimming a native stroke drops round-capped dots within the trim window.                      | packages/pdf/src/strokeOps.ts:57 (writeNative)       |     2 |     2 | medium   |
| D7  | A non-finite dash offset cancels the dash phase adjustment for a trim cut.                    | packages/pdf/src/strokeOps.ts:42 (strokeStyleOps)    |     2 |     4 | low      |
| D8  | PDF text omits narrow no-break spaces.                                                        | packages/pdf/src/textOps.ts:110 (writeText)          |     2 |     4 | medium   |
| D9  | An unsupported outline stroke can erase a glyph's supported fill.                             | packages/pdf/src/textSegment.ts:264 (writeSegment)   |     2 |     3 | medium   |
| D10 | One long glyph can cause every glyph in its text segment to render with a solid stroke.       | packages/pdf/src/textSegment.ts:284 (writeSegment)   |     2 |     4 | low      |
| D11 | Positive stroke widths can round to PDF hairlines.                                            | packages/pdf/src/strokeOps.ts:28 (strokeStyleOps)    |     2 |     4 | low      |
| D12 | Embedded glyphs following an outline fallback can paint before it.                            | packages/pdf/src/textOps.ts:128 (writeText)          |     2 |     3 | medium   |
| D13 | Dropped text commands can suppress the language of valid text.                                | packages/pdf/src/textOps.ts:141 (writeText)          |     2 |     4 | low      |
| D14 | The stated minimum page size differs from the accepted minimum.                               | packages/pdf/src/writePdf.ts:74 (hasArea)            |     2 |     4 | low      |
| D15 | Marker gradients resolve against the placed bounds and lose the marker head's rotation.       | packages/pdf/src/strokeOps.ts:110 (writeStroke)      |     3 |     2 | medium   |
| D16 | Anisotropic transforms stretch screen-sized markers.                                          | packages/pdf/src/strokeOps.ts:51 (resolveStroke)     |     4 |     2 | medium   |
| D17 | A NaN stroke width silently bypasses command validation.                                      | packages/pdf/src/strokeOps.ts:107 (writeStroke)      |     4 |     1 | low      |
| D18 | Outline fallback strokes synthetic italic glyphs in the wrong coordinate frame.               | packages/pdf/src/textOutlines.ts:65 (outlineCommand) |     4 |     1 | low      |
| D19 | A zero-size glyph causes visible text in the same command to be dropped.                      | packages/pdf/src/textSegment.ts:181 (textObject)     |     4 |     1 | medium   |
| D20 | Skipping a color keycap can leave a stray ASCII digit.                                        | packages/pdf/src/textOps.ts:112 (writeText)          |     4 |     1 | medium   |
| D21 | A gradient clips glyph ink that extends beyond the estimated text rectangle.                  | packages/pdf/src/textSegment.ts:60 (inkBox)          |     4 |     1 | low      |
| D22 | Outlined strokes paint inherited marker outlines twice.                                       | packages/pdf/src/strokeOps.ts:115 (writeStroke)      |     5 |     1 | medium   |
| D23 | A language span can label neighboring fallback content with the wrong language                | packages/pdf/src/textOps.ts:184 (writeText)          |     6 |     3 | low      |
| D24 | Mixed vector and raster text clips glyph overhang and repaints neighboring ink                | packages/pdf/src/textOps.ts:192 (writeText)          |     6 |     5 | medium   |
| D25 | The catalog can infer a language that visible fallback text does not share                    | packages/pdf/src/writePdf.ts:144 (writePages)        |     6 |     3 | low      |
| D26 | A screen-sized arrow can leave a gap at the end of a world-width shaft                        | packages/pdf/src/strokeOps.ts:78 (writeNative)       |     6 |     3 | medium   |
| D27 | Outlining a stroke discards the screen geometry of its line-colored heads                     | packages/pdf/src/strokeOps.ts:127 (writeStroke)      |     6 |     2 | medium   |
| D28 | Native text stroking leaves a synthetic italic glyph's ribbon unsheared                       | packages/pdf/src/textSegment.ts:285 (writeSegment)   |     6 |     5 | medium   |
| D29 | A gradient fill makes a native text stroke depend on optional outlines                        | packages/pdf/src/textSegment.ts:305 (writeSegment)   |     6 |     4 | medium   |
| D30 | Synthetic italic fallback shears text-local paint along with the glyph                        | packages/pdf/src/textOutlines.ts:91 (outlineCommand) |     6 |     2 | medium   |
| D31 | Synthetic bold can turn embeddable text invisible when outlines are unavailable               | packages/pdf/src/textSegment.ts:294 (writeSegment)   |     6 |     5 | medium   |
| D32 | Missing optional outlines disable the dash-length guard on embedded glyphs                    | packages/pdf/src/textSegment.ts:232 (dashLength)     |     6 |     2 | low      |
| D33 | A whole-command raster can paint an emoji that the PDF reports as omitted                     | packages/pdf/src/textOps.ts:197 (writeText)          |     7 |     4 | medium   |
| D34 | An outline lookup error prevents a canvas face from using the raster fallback                 | packages/pdf/src/textOps.ts:169 (writeText)          |     7 |     1 | low      |
| D35 | A native square-capped point stroke disappears                                                | packages/pdf/src/strokeOps.ts:121 (writeStroke)      |     8 |     2 | medium   |
| D36 | Dash rounding can turn a visible ribbon into an all-gap pattern                               | packages/pdf/src/strokeOps.ts:40 (strokeStyleOps)    |     8 |     1 | low      |
| D37 | The blank filter discards the drawable Ogham space mark                                       | packages/pdf/src/textOps.ts:139 (writeText)          |     8 |     2 | low      |
| D38 | An outlined stroke can cover a preceding glyph's stroke with a later fill                     | packages/pdf/src/textSegment.ts:251 (paintOutlines)  |     8 |     1 | medium   |
| D39 | PDF strokes lose constant screen width under nonuniform scaling                               | packages/pdf/src/strokeOps.ts:120 (writeStroke)      |     9 |     1 | medium   |
| D40 | Export can use stale bounds for local text gradients after font loading                       | packages/pdf/src/textOps.ts:115 (writeText)          |    10 |     1 | medium   |
