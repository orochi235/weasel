# pdf.resources: saturation

Repeated blind reviews of the area `pdf.resources` (5 files, 1033 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.13. `skulkr scour report pdf.resources` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        5 |   4 |        5 |   4 |   1 |        6.5 |    1.5 |    44.4% | $0.26 |    $0.08 |     0.8 |
|   3 | codex  |        7 |   3 |        8 |   4 |   3 |        9.8 |    1.8 |    17.6% | $0.31 |    $0.09 |     1.0 |
|   4 | codex  |        8 |   3 |       11 |   4 |   5 |       12.2 |    1.2 |    10.4% | $0.34 |    $0.10 |     1.4 |
|   5 | codex  |        6 |   2 |       13 |   4 |   7 |       13.9 |    0.9 |     7.9% | $0.32 |    $0.11 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         6 |       14 |        5.0 |    1.5 |    11.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                  | where                                                   | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------|------:|------:|----------|
| D1  | Gradients with transparent stops change hue in PDF because the color ramp is interpolated straight rather than premultiplied                            | packages/pdf/src/shading.ts:60                          |     – |     0 | medium   |
| D2  | PDF export blurs hard stops in OKLab and OKLCH gradients because evenly spaced samples replace the original stops and omit the two sides of a hard stop | packages/pdf/src/shading.ts:103                         |     1 |     5 | medium   |
| D3  | Nearby gradient stops can serialize to the same stitching bound                                                                                         | packages/pdf/src/shading.ts:186 (rampFunction)          |     2 |     4 | medium   |
| D4  | The PDF checker accepts collapsed stitching intervals                                                                                                   | packages/pdf/src/pdfCheck.fixture.ts:64 (checkFunction) |     2 |     2 | low      |
| D5  | A hard stop at offset 1 loses its end color beyond the gradient                                                                                         | packages/pdf/src/shading.ts:164 (rampSegments)          |     2 |     2 | medium   |
| D6  | The PDF reader ignores xref entry generations                                                                                                           | packages/pdf/src/pdfReader.fixture.ts:225 (readPdf)     |     2 |     2 | low      |
| D7  | The fixture reader can throw on a long ASCII text string                                                                                                | packages/pdf/src/pdfReader.fixture.ts:271 (textOf)      |     3 |     2 | low      |
| D8  | A rounded-up page axis can clip content on the other axis                                                                                               | packages/pdf/src/regionsPdf.ts:74 (pagesOf)             |     3 |     2 | medium   |
| D9  | PDF export can miss omissions introduced after warm-up                                                                                                  | packages/pdf/src/regionsPdf.ts:99 (writeRegions)        |     3 |     1 | medium   |
| D10 | The PDF checker accepts text-showing operators before any font has been selected                                                                        | packages/pdf/src/pdfCheck.fixture.ts:227 (checkOps)     |     4 |     1 | low      |
| D11 | Color matrices clamp gradient endpoint colors before PDF interpolation, so the ramp between them is wrong                                               | packages/pdf/src/shading.ts:111 (stopsOf)               |     4 |     2 | medium   |
| D12 | Small positive radial gradient radii are enlarged before export                                                                                         | packages/pdf/src/shading.ts:205 (geometryOf)            |     4 |     2 | low      |
| D13 | The PDF fixture reader drops a leading U+FEFF from written names                                                                                        | packages/pdf/src/pdfReader.fixture.ts:64 (Lexer.name)   |     5 |     1 | low      |
| D14 | The PDF checker skips every direct shading after the first                                                                                              | packages/pdf/src/pdfCheck.fixture.ts:71 (checkShading)  |     5 |     1 | low      |
