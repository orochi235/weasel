# pdf.text: saturation

Repeated blind reviews of the area `pdf.text` (6 files, 815 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report pdf.text` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       22 |       25.8 |    3.8 |     7.9% |       – |
| all sources | Chao2     |         6 |       22 |        5.0 |    3.8 |     7.9% |       – |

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
