# font.outline.parser: saturation

Repeated blind reviews of the area `font.outline.parser` (2 files, 472 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: the next defect would cost about $0.30, over the limit of $0.29 (4× the $0.07 going rate). The next defect should cost about $0.30. `skulkr scour report font.outline.parser` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.75 |    $0.37 |     1.5 |
|   2 | claude |        3 |   2 |        4 |   3 |   1 |        4.8 |    0.8 |    36.0% | $0.57 |    $0.33 |     1.6 |
|   3 | claude |        2 |   1 |        5 |   3 |   2 |        6.5 |    1.5 |    25.7% | $0.76 |    $0.42 |     2.3 |
|   4 | claude |        3 |   1 |        7 |   5 |   1 |       10.8 |    3.8 |    44.1% | $0.73 |    $0.40 |     2.1 |
|   5 | claude |        4 |   2 |        9 |   5 |   3 |       12.3 |    3.3 |    27.5% | $0.85 |    $0.41 |     2.7 |
|   6 | claude |        2 |   0 |        9 |   4 |   3 |       11.2 |    2.2 |    19.2% | $0.57 |    $0.47 |     1.6 |
|   7 | codex  |        1 |   0 |        9 |   3 |   4 |       10.0 |    1.0 |    12.2% | $0.14 |    $0.49 |     0.1 |
|   8 | codex  |        5 |   5 |       14 |   8 |   4 |       21.0 |    7.0 |    31.8% | $0.30 |    $0.33 |     1.0 |
|   9 | codex  |        5 |   1 |       15 |   5 |   8 |       16.4 |    1.4 |    13.2% | $0.33 |    $0.33 |     1.3 |
|  10 | codex  |        3 |   1 |       16 |   6 |   6 |       18.7 |    2.7 |    16.4% | $0.27 |    $0.33 |     1.1 |
|  11 | codex  |        3 |   0 |       16 |   6 |   5 |       19.3 |    3.3 |    15.6% | $0.28 |    $0.35 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |        9 |       13.2 |    4.2 |    25.7% |       – |
| claude         | Chao2     |        11 |       10 |       12.4 |    2.4 |    18.3% |       – |
| all sources    | Chao2     |        17 |       17 |       11.0 |   27.0 |    61.4% |       – |
| claude × codex | Chapman   |         – |       16 |       44.0 |   28.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                 | where                                                                                                                  | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | CFF2 outlines (font.tables.cff2) are reported as truetype by embeddingOf, which misroutes PDF and SVG font embedding                                                   | packages/font/src/outline/opentypeParser.ts:185 (embeddingOf)                                                          |     4 |      2 |     0 | medium   |
| D2  | The cmap and CFF checks read a different table than opentype.js parses when a tag is listed twice or a table's length runs past the file                               | packages/font/src/outline/opentypeParser.ts:236 (createOpenTypeParser), packages/font/src/outline/sfnt.ts:63 (tableOf) |     – |      0 |     0 | high     |
| D3  | enableLocalFontOutlines registers every named instance of an installed variable font, but the parser it attaches rejects every instance except the default             | packages/font/src/outline/localFonts.ts:177 (enableLocalFontOutlines)                                                  |     1 |      3 |     0 | medium   |
| D4  | styleQualifierCount does not count a style word that joins a width and a weight ("CondensedBold") as a qualifier, so the condensed face can take the plain face's slot | packages/font/src/outline/localFonts.ts:110 (styleQualifierCount)                                                      |     1 |      1 |     1 | low      |
| D5  | embeddingOf takes the embedding ascent/descent from hhea while the face's own ascender comes from faceMetrics, so the two disagree                                     | packages/font/src/outline/opentypeParser.ts:199 (embeddingOf)                                                          |     2 |      1 |     0 | low      |
| D6  | "ExtraHeavy" / "UltraHeavy" parse as weight 900 instead of 950 like ExtraBlack                                                                                         | packages/font/src/outline/localFonts.ts:55 (WEIGHT_WORDS)                                                              |     2 |      2 |     0 | low      |
| D7  | A family's "Roman" or "Plain" face loses its weight-400 slot to a lighter "Book" face                                                                                  | packages/font/src/outline/localFonts.ts:105 (styleQualifierCount), WEIGHT_WORDS at :54                                 |     3 |      3 |     0 | medium   |
| D8  | When the family has no plain face at a given weight, a width-qualified face (e.g. Condensed) is registered in the plain family's slot for that weight                  | packages/font/src/outline/localFonts.ts:166 (enableLocalFontOutlines)                                                  |     4 |      2 |     0 | medium   |
| D9  | outlinesEmbeddable ignores the fsType No Subsetting bit, so a font that forbids subsetting is subset into PDFs                                                         | packages/font/src/outline/opentypeParser.ts:186 (outlinesEmbeddable)                                                   |     5 |      1 |     0 | low      |
| D10 | The result's families list leaves out a family whose installed faces were all kept, though the doc says it lists every family that now has an outline face             | packages/font/src/outline/localFonts.ts:179 (enableLocalFontOutlines)                                                  |     5 |      1 |     0 | low      |
| D11 | A disposable machine-font request can lose its outlines when local fonts are enabled                                                                                   | packages/font/src/outline/localFonts.ts:227 (registerLocalFontOutlines)                                                |     8 |      0 |     4 | medium   |
| D12 | A glyph-ready subscriber can make local registration reject after a face has already been registered                                                                   | packages/font/src/outline/localFonts.ts:240 (registerLocalFontOutlines)                                                |     8 |      0 |     2 | low      |
| D13 | Case differences in family names block local outline upgrades                                                                                                          | packages/font/src/outline/localFonts.ts:205 (registerLocalFontOutlines)                                                |     8 |      0 |     1 | medium   |
| D14 | Named instances inside variable font collections fail before instance lookup                                                                                           | packages/font/src/outline/opentypeParser.ts:256 (createOpenTypeParser)                                                 |     8 |      0 |     4 | medium   |
| D15 | A synthesized instance name can override an explicit PostScript name                                                                                                   | packages/font/src/outline/opentypeParser.ts:324 (requireInstanceCoordinates)                                           |     8 |      0 |     3 | low      |
| D16 | Hiragino Sans W0 and W1 map to the same weight, so the two faces compete for one outline slot                                                                          | packages/font/src/outline/localFonts.ts:102 (numberedWeight)                                                           |     9 |      0 |     1 | low      |
| D17 | Width detection misses an abbreviated width that follows a standalone Demi weight, so the width-qualified face is not recognized as one                                | packages/font/src/outline/localFonts.ts:206 (registerLocalFontOutlines)                                                |    10 |      0 |     1 | low      |
