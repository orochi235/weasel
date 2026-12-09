# pdf.fonts: saturation

Repeated blind reviews of the area `pdf.fonts` (9 files, 815 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (3.0%). The next defect should cost about $0.51. `skulkr scour report pdf.fonts` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       11 |  10 |       11 |  10 |   1 |       22.3 |   11.3 |    69.4% | $0.28 |    $0.03 |     2.0 |
|   3 | codex  |        8 |   4 |       15 |  10 |   5 |       21.7 |    6.7 |    33.3% | $0.21 |    $0.03 |     1.7 |
|   4 | codex  |       14 |   1 |       16 |   1 |  12 |       16.0 |    0.0 |     0.3% | $0.30 |    $0.05 |     2.6 |
|   5 | codex  |       13 |   1 |       17 |   2 |   2 |       17.8 |    0.8 |     2.8% | $0.24 |    $0.06 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       17 |       17.8 |    0.8 |     3.0% |       – |
| all sources | Chao2     |         6 |       17 |        5.0 |    0.8 |     3.0% |       – |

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
| D12 | PDF export rounds small rotations away at ordinary page sizes.                                                            | packages/pdf/src/content.ts:14 (affinePlaces)                |     3 |     3 | medium   |
| D13 | Nested shears cause PDF export to underestimate the precision needed for path coordinates.                                | packages/pdf/src/content.ts:24 (stretch)                     |     3 |     3 | low      |
| D14 | Whole-font embedding can copy a known out-of-bounds table into the PDF.                                                   | packages/pdf/src/fonts/embedFont.ts:222 (DocumentFonts.load) |     3 |     3 | low      |
| D15 | Font embedding accepts an out-of-range glyph from a custom font source.                                                   | packages/pdf/src/fonts/embedFont.ts:85 (Face.useGlyph)       |     3 |     2 | low      |
| D16 | Rolling back a painted path leaves its unused shading in the PDF.                                                         | packages/pdf/src/drawCommands.ts:173 (writeOne)              |     4 |     1 | low      |
| D17 | WOFF TrueType faces are embedded instead of using the documented outline fallback.                                        | packages/pdf/src/fonts/fontSource.ts:12 (registryFontSource) |     5 |     1 | low      |
