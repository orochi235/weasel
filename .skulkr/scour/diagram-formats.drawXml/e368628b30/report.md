# diagram-formats.drawXml: saturation

Repeated blind reviews of the area `diagram-formats.drawXml` (16 files, 1554 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D5 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report diagram-formats.drawXml` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.1 |
|   2 | codex  |        1 |   1 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.13 |    $0.10 |     0.2 |
|   3 | codex  |       19 |  19 |       22 |  22 |   0 |      176.0 |  154.0 |    95.5% | $0.40 |    $0.03 |     8.2 |
|   4 | codex  |       13 |   5 |       27 |  19 |   8 |       43.9 |   16.9 |    42.4% | $0.37 |    $0.04 |     1.5 |
|   5 | codex  |        7 |   3 |       30 |  20 |   8 |       50.0 |   20.0 |    39.7% | $0.31 |    $0.05 |     1.0 |
|   6 | codex  |       12 |   2 |       32 |  18 |   8 |       48.9 |   16.9 |    28.3% | $0.36 |    $0.05 |     1.4 |
|   7 | codex  |        9 |   2 |       34 |  20 |   6 |       62.6 |   28.6 |    28.9% | $0.35 |    $0.06 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       31 |       50.3 |   19.3 |    24.1% |       – |
| all sources | Chao2     |         7 |       34 |        7.0 |   28.6 |    28.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                   | where                                                                    | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|----------|
| D1  | Duplicate explicit cell IDs make both output vertices take the last vertex's origin, since pageCells resolves origins by the original ID; connectors resolve ambiguously | packages/diagram-formats/src/drawXml/cells.ts:89 (cellsOf)               |     1 |     1 | medium   |
| D2  | Building the child index spreads the layer's whole existing child list for each shape, so import is quadratic in shapes per layer                                        | packages/diagram-formats/src/drawXml/pageCells.ts:88                     |     1 |     1 | low      |
| D3  | Exported connector label fraction is measured along the node-center/waypoint line, ignoring explicit ports, so the label shifts on the exported connector                | packages/diagram-formats/src/drawXml/writeEdge.ts:75                     |     2 |     1 | low      |
| D4  | Indented HTML blocks create spurious blank rows in the label text                                                                                                        | packages/diagram-formats/src/drawXml/cellText.ts:35 (htmlText)           |     3 |     2 | medium   |
| D5  | Quoted greater-than signs in HTML attributes leak markup into labels                                                                                                     | packages/diagram-formats/src/drawXml/cellText.ts:39 (htmlText)           |     3 |     5 | medium   |
| D6  | Wrapper tooltips can disappear without a loss warning                                                                                                                    | packages/diagram-formats/src/drawXml/cells.ts:62 (extrasOf)              |     3 |     4 | low      |
| D7  | Swimlane header depth is silently discarded                                                                                                                              | packages/diagram-formats/src/drawXml/vocabulary.ts:97 (REGION_KEYS)      |     3 |     4 | medium   |
| D8  | A contrasting swimlane header fill is silently dropped                                                                                                                   | packages/diagram-formats/src/drawXml/readStyle.ts:100 (regionColorsOf)   |     3 |     2 | medium   |
| D9  | Plain containers acquire a header on the wrong side without a warning                                                                                                    | packages/diagram-formats/src/drawXml/vocabulary.ts:97 (REGION_KEYS)      |     3 |     1 | medium   |
| D10 | Explicit page names that look like defaults disappear on round trip                                                                                                      | packages/diagram-formats/src/drawXml/read.ts:120 (readDrawXml)           |     3 |     1 | low      |
| D11 | A written group can disappear along with the connectors attached to it                                                                                                   | packages/diagram-formats/src/drawXml/writePage.ts:57 (parentsOf)         |     3 |     3 | medium   |
| D12 | An imported custom lane stroke width is replaced by the lane's fixed width on export without a diagnostic                                                                | packages/diagram-formats/src/drawXml/readStyle.ts:100 (regionColorsOf)   |     3 |     3 | medium   |
| D13 | Header rows lose the header band without a coverage warning                                                                                                              | packages/diagram-formats/src/drawXml/coverage.ts:33 (DRAW_COVERAGE)      |     3 |     1 | medium   |
| D14 | Collapsed nodes can report a font loss for text that was never drawn                                                                                                     | packages/diagram-formats/src/drawXml/writeStyle.ts:63 (fontParts)        |     3 |     2 | low      |
| D15 | End labels drop the connector's resolved label color on export                                                                                                           | packages/diagram-formats/src/drawXml/writeEdge.ts:94 (writeEdge)         |     3 |     4 | medium   |
| D16 | A connector with only an end label loses that label's color on import                                                                                                    | packages/diagram-formats/src/drawXml/readPage.ts:164 (readEdge)          |     3 |     3 | medium   |
| D17 | The reader silently ignores a straight-route override                                                                                                                    | packages/diagram-formats/src/drawXml/readStyle.ts:139 (routerOf)         |     3 |     5 | medium   |
| D18 | A group-shaped edge label loses its shape without a diagnostic                                                                                                           | packages/diagram-formats/src/drawXml/vocabulary.ts:128 (LABEL_KEYS)      |     3 |     1 | low      |
| D19 | HTML comments can contribute text and line breaks to labels                                                                                                              | packages/diagram-formats/src/drawXml/cellText.ts:35 (htmlText)           |     3 |     1 | low      |
| D20 | Valid XML with an internal doctype subset is missed by format detection                                                                                                  | packages/diagram-formats/src/drawXml/format.ts:7 (ROOT)                  |     3 |     2 | low      |
| D21 | Absolute edge label coordinates are interpreted as relative coordinates                                                                                                  | packages/diagram-formats/src/drawXml/readStyle.ts:218 (labelPlacementOf) |     3 |     2 | medium   |
| D22 | A literal text alignment override is lost on icons whose label is external by default                                                                                    | packages/diagram-formats/src/drawXml/readStyle.ts:134 (verticalAlignOf)  |     3 |     1 | medium   |
| D23 | Generated page IDs take IDs explicitly assigned to later pages                                                                                                           | packages/diagram-formats/src/drawXml/read.ts:106 (readDrawXml)           |     4 |     1 | low      |
| D24 | Shapes directly in pools lose their membership without a warning                                                                                                         | packages/diagram-formats/src/drawXml/readPage.ts:75 (readRegion)         |     4 |     1 | low      |
| D25 | Overridden bare styles still control cell kind and default paint                                                                                                         | packages/diagram-formats/src/drawXml/style.ts:55 (hasStyleName)          |     4 |     1 | medium   |
| D26 | Export returns XML its own reader rejects when there are no graph pages                                                                                                  | packages/diagram-formats/src/drawXml/write.ts:20 (writeDrawXml)          |     4 |     2 | medium   |
| D27 | Empty HTML cells generate warnings about text they do not display                                                                                                        | packages/diagram-formats/src/drawXml/vocabulary.ts:145 (styleAs)         |     4 |     1 | low      |
| D28 | Import ignores the stored collapse state of draw.io containers                                                                                                           | packages/diagram-formats/src/drawXml/cells.ts:70 (rawCell)               |     5 |     1 | medium   |
| D29 | Export uses the expanded height for a collapsed node                                                                                                                     | packages/diagram-formats/src/drawXml/writePage.ts:126 (writePage)        |     5 |     1 | medium   |
| D30 | Exported end labels trigger generic alignment-loss warnings on reimport                                                                                                  | packages/diagram-formats/src/drawXml/vocabulary.ts:130 (LABEL_KEYS)      |     5 |     1 | low      |
| D31 | An element named parsererror in well-formed XML is mistaken for a parse failure, so the file fails to import                                                             | packages/diagram-formats/src/drawXml/read.ts:13 (parseXml)               |     6 |     1 | low      |
| D32 | A bare BPMN task marker is dropped on import without a warning                                                                                                           | packages/diagram-formats/src/drawXml/vocabulary.ts:91 (VERTEX_KEYS)      |     6 |     1 | low      |
| D33 | Generated cell IDs can attach previously unresolved references                                                                                                           | packages/diagram-formats/src/drawXml/cells.ts:114 (referrer)             |     7 |     1 | low      |
| D34 | Connector label displacement uses the wrong segment around a bend                                                                                                        | packages/diagram-formats/src/drawXml/readStyle.ts:223 (labelPlacementOf) |     7 |     1 | medium   |
