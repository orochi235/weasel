# pdf.fonts: saturation

Repeated blind reviews of the area `pdf.fonts` (11 files, 815 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D19 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr scour report pdf.fonts` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       11 |  10 |       11 |  10 |   1 |       22.3 |   11.3 |    69.4% | $0.28 |    $0.03 |     2.0 |
|   3 | codex  |        8 |   4 |       14 |   9 |   5 |       19.4 |    5.4 |    30.5% | $0.21 |    $0.04 |     1.7 |
|   4 | codex  |       14 |   1 |       15 |   1 |  11 |       15.0 |    0.0 |     0.4% | $0.30 |    $0.05 |     2.6 |
|   5 | codex  |       13 |   1 |       16 |   2 |   2 |       16.8 |    0.8 |     3.0% | $0.24 |    $0.07 |     2.0 |
|   6 | codex  |        6 |   5 |       21 |   7 |   2 |       31.2 |   10.2 |    12.8% | $0.32 |    $0.07 |     1.2 |
|   7 | codex  |        5 |   1 |       22 |   4 |   6 |       23.1 |    1.1 |     4.9% | $0.31 |    $0.08 |     1.0 |
|   8 | codex  |        5 |   1 |       23 |   4 |   4 |       24.8 |    1.8 |     5.3% | $0.30 |    $0.09 |     1.0 |
|   9 | codex  |        5 |   1 |       24 |   5 |   2 |       29.6 |    5.6 |     7.1% | $0.34 |    $0.10 |     1.4 |
|  10 | codex  |        6 |   3 |       27 |   7 |   3 |       34.4 |    7.4 |     9.0% | $0.39 |    $0.10 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       15.0 |    4.0 |    16.8% |       – |
| all sources | Chao2     |        11 |       27 |       10.0 |    7.4 |     9.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                    | where                                                        | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------|------:|------:|----------|
| D1  | PDF export can round an invertible transform into a singular matrix, collapsing artwork that still has area in the scene. | packages/pdf/src/content.ts:14                               |     1 |     2 | medium   |
| D2  | Non-solid fills silently discard vertex colors                                                                            | packages/pdf/src/drawCommands.ts:106 (writeFill)             |     2 |     3 | medium   |
| D3  | Infinite gradient opacity bypasses the non-finite command check                                                           | packages/pdf/src/drawCommands.ts:83 (writeShadedFill)        |     2 |     3 | low      |
| D4  | Composite replay can redraw a command the writer already dropped                                                          | packages/pdf/src/drawCommands.ts:57 (pageThrough)            |     2 |     3 | medium   |
| D5  | Dropped text changes the PDF's inferred language                                                                          | packages/pdf/src/drawCommands.ts:172 (writeOne)              |     2 |     4 | low      |
| D6  | Font subsetting ignores the face's no-subsetting flag                                                                     | packages/pdf/src/fonts/embedFont.ts:146 (Face.write)         |     2 |     4 | medium   |
| D7  | Different embedded subsets reuse the same subset tag                                                                      | packages/pdf/src/fonts/embedFont.ts:147 (Face.write)         |     2 |     3 | medium   |
| D8  | A large font exhausts alternate text codes with most CIDs still free                                                      | packages/pdf/src/fonts/embedFont.ts:92 (Face.useGlyph)       |     2 |     3 | low      |
| D9  | TrueType validation accepts composite glyphs with missing components                                                      | packages/pdf/src/fonts/subset.ts:157 (checkTrueType)         |     2 |     3 | low      |
| D10 | TrueType validation accepts truncated glyph records and instructions                                                      | packages/pdf/src/fonts/subset.ts:57 (componentsOf)           |     2 |     3 | low      |
| D11 | Solid paint opacity reaches the color matrix in the wrong order                                                           | packages/pdf/src/color.ts:27 (solidColor)                    |     2 |     3 | medium   |
| D12 | PDF export rounds small rotations away at ordinary page sizes.                                                            | packages/pdf/src/content.ts:14 (affinePlaces)                |     3 |     4 | medium   |
| D13 | Nested shears cause PDF export to underestimate the precision needed for path coordinates.                                | packages/pdf/src/content.ts:24 (stretch)                     |     3 |     3 | low      |
| D14 | Whole-font embedding can copy a known out-of-bounds table into the PDF.                                                   | packages/pdf/src/fonts/embedFont.ts:222 (DocumentFonts.load) |     3 |     3 | low      |
| D15 | Font embedding accepts an out-of-range glyph from a custom font source.                                                   | packages/pdf/src/fonts/embedFont.ts:85 (Face.useGlyph)       |     3 |     2 | low      |
| D16 | Rolling back a painted path leaves its unused shading in the PDF.                                                         | packages/pdf/src/drawCommands.ts:173 (writeOne)              |     4 |     1 | low      |
| D17 | WOFF TrueType faces are embedded instead of using the documented outline fallback.                                        | packages/pdf/src/fonts/fontSource.ts:12 (registryFontSource) |     5 |     1 | low      |
| D18 | An abandoned shaped cluster can leave an unused font object in the PDF                                                    | packages/pdf/src/fonts/embedFont.ts:102 (Face.useGlyph)      |     6 |     1 | low      |
| D19 | TrueType validation accepts a simple glyph whose flag run exceeds its point count                                         | packages/pdf/src/fonts/subset.ts:82 (checkSimple)            |     6 |     5 | low      |
| D20 | TrueType validation accepts cyclic composite glyphs                                                                       | packages/pdf/src/fonts/subset.ts:203 (checkTrueType)         |     6 |     4 | low      |
| D21 | A composite replay can bring back an image the PDF writer skipped                                                         | packages/pdf/src/drawCommands.ts:158 (writeCommand)          |     6 |     3 | medium   |
| D22 | Composite instruction validation only consults the last component                                                         | packages/pdf/src/fonts/subset.ts:113 (componentsOf)          |     6 |     5 | low      |
| D23 | A skipped group occurrence suppresses later valid occurrences of the same group in backdrop replay                        | packages/pdf/src/drawCommands.ts:73 (kept)                   |     7 |     3 | low      |
| D24 | The TrueType fixture writes a maximum-profile (maxp) table for a different outline format                                 | packages/pdf/src/fonts/sfnt.fixture.ts:16 (tinySfnt)         |     8 |     2 | low      |
| D25 | Whole-font embedding changes valid PostScript names                                                                       | packages/pdf/src/fonts/embedFont.ts:38 (baseFontName)        |     9 |     1 | low      |
| D26 | Composite backdrops replay groups the writer already skipped                                                              | packages/pdf/src/drawCommands.ts:70 (kept)                   |    10 |     1 | medium   |
| D27 | TrueType validation accepts a maxp table for the wrong outline format                                                     | packages/pdf/src/fonts/subset.ts:188 (checkTrueType)         |    10 |     1 | low      |
| D28 | Color matrices change the interpolation of scaled texture fills                                                           | packages/pdf/src/color.ts:36 (foldPixels)                    |    10 |     1 | medium   |
