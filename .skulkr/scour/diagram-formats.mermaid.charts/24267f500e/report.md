# diagram-formats.mermaid.charts: saturation

Repeated blind reviews of the area `diagram-formats.mermaid.charts` (27 files, 1412 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D12 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report diagram-formats.mermaid.charts` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.15 |    $0.15 |     0.2 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.42 |    $0.05 |     2.1 |
|   3 | codex  |       11 |   5 |       16 |  10 |   6 |       21.6 |    5.6 |    28.4% | $0.39 |    $0.06 |     1.8 |
|   4 | codex  |        6 |   1 |       17 |  10 |   3 |       29.5 |   12.5 |    29.8% | $0.41 |    $0.08 |     2.1 |
|   5 | codex  |       10 |   4 |       21 |  11 |   5 |       30.7 |    9.7 |    23.6% | $0.38 |    $0.08 |     2.1 |
|   6 | codex  |        8 |   3 |       24 |  14 |   5 |       40.3 |   16.3 |    26.6% | $0.36 |    $0.09 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       23 |       36.5 |   13.5 |    24.2% |       – |
| all sources | Chao2     |         7 |       27 |        6.0 |   24.8 |    31.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                       | where                                                                                    | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A trailing comma bypasses the Sankey row's field-count check: csvFields drops the empty last field, so a malformed four-field row is accepted                | packages/diagram-formats/src/mermaid/sankey/read.ts:36 (csvFields)                       |     – |     0 | low      |
| D2  | A named radar curve silently ignores a repeated value for the same axis instead of raising a line-numbered error                                             | packages/diagram-formats/src/mermaid/radar/parse.ts:83                                   |     – |     0 | low      |
| D3  | A plain mind map node's explicit ID is dropped on write, so reimport generates a new ID without warning                                                      | packages/diagram-formats/src/mermaid/mindmap/write.ts:54                                 |     – |     0 | low      |
| D4  | Kanban import's page-height estimate wraps the raw escaped card label rather than the decoded rows, oversizing the page                                      | packages/diagram-formats/src/mermaid/kanban/read.ts:65                                   |     1 |     1 | –        |
| D5  | Journey export sanitizes actor names independently, collapsing distinct actors (e.g. "Design, QA" vs "Design QA") into one name                              | packages/diagram-formats/src/mermaid/journey/write.ts:56                                 |     – |     0 | –        |
| D6  | Journey writer checks a title or section name for emptiness before stripping its syntax characters, so a name that is empty after stripping is still written | packages/diagram-formats/src/mermaid/journey/write.ts:47 (writeMermaidJourney; also :49) |     – |     0 | low      |
| D7  | A journey can import an unnamed section, which the exporter then silently merges into the preceding section                                                  | packages/diagram-formats/src/mermaid/journey/write.ts:53 (writeMermaidJourney)           |     2 |     2 | medium   |
| D8  | Mind map export drops reachable shapes when a cycle claims an incoming edge first                                                                            | packages/diagram-formats/src/mermaid/mindmap/write.ts:29 (writeMindmap)                  |     2 |     2 | medium   |
| D9  | A card listed in two kanban columns silently loses one placement on export                                                                                   | packages/diagram-formats/src/mermaid/kanban/write.ts:47 (KanbanWriter constructor)       |     2 |     4 | medium   |
| D10 | An empty front matter title overrides the pie's accessible page name                                                                                         | packages/diagram-formats/src/mermaid/pie/read.ts:46 (readMermaidPie)                     |     2 |     1 | medium   |
| D11 | Quadrant export drops a high axis label that its parser can represent                                                                                        | packages/diagram-formats/src/mermaid/quadrant/write.ts:17 (axisLine)                     |     2 |     4 | medium   |
| D12 | Repeated radar axis IDs are accepted, so keyed curves silently reuse one value for several axes                                                              | packages/diagram-formats/src/mermaid/radar/parse.ts:88 (resolve)                         |     2 |     5 | medium   |
| D13 | Requirement fields named accTitle or accDescr are swallowed as accessibility metadata                                                                        | packages/diagram-formats/src/mermaid/requirement/parse.ts:34 (parseRequirementDiagram)   |     2 |     5 | medium   |
| D14 | Sankey import breaks quoted CSV fields that span physical lines                                                                                              | packages/diagram-formats/src/mermaid/sankey/read.ts:45 (readMermaidSankey)               |     2 |     4 | medium   |
| D15 | Requirement export mistakes a sole angle-bracket label for a block kind                                                                                      | packages/diagram-formats/src/mermaid/requirement/write.ts:49 (nameRow)                   |     2 |     1 | low      |
| D16 | A Sankey link whose source begins with accTitle is swallowed as accessibility metadata                                                                       | packages/diagram-formats/src/mermaid/sankey/read.ts:42 (readMermaidSankey)               |     2 |     2 | medium   |
| D17 | Kanban lane ID renaming can consume a later lane's original ID                                                                                               | packages/diagram-formats/src/mermaid/kanban/write.ts:55 (KanbanWriter.constructor)       |     3 |     1 | medium   |
| D18 | Packet export silently turns an empty-labeled field into a gap                                                                                               | packages/diagram-formats/src/mermaid/packet/write.ts:35 (writeMermaidPacket)             |     3 |     1 | medium   |
| D19 | Pie slice labels containing literal digit-bearing entities can merge on reload                                                                               | packages/diagram-formats/src/mermaid/pie/write.ts:17 (writeMermaidPie)                   |     3 |     1 | medium   |
| D20 | Requirement export silently renames distinct blocks after a duplicate consumes their name                                                                    | packages/diagram-formats/src/mermaid/requirement/write.ts:70 (blockNames)                |     3 |     2 | medium   |
| D21 | Mind map export silently rewrites a bracketed node's non-ASCII ID                                                                                            | packages/diagram-formats/src/mermaid/mindmap/write.ts:55 (writeMindmap)                  |     3 |     2 | medium   |
| D22 | Journey section headings lose colons on export                                                                                                               | packages/diagram-formats/src/mermaid/journey/write.ts:51 (writeMermaidJourney)           |     4 |     1 | low      |
| D23 | Explicit downward requirement direction disappears on export                                                                                                 | packages/diagram-formats/src/mermaid/requirement/write.ts:83 (writeRequirementDiagram)   |     5 |     1 | low      |
| D24 | Kanban export silently changes column and card IDs                                                                                                           | packages/diagram-formats/src/mermaid/kanban/write.ts:54 (KanbanWriter)                   |     5 |     1 | low      |
| D25 | Kanban round trip drops blank lines and explicit text row boundaries in card labels                                                                          | packages/diagram-formats/src/mermaid/kanban/write.ts:84 (KanbanWriter.card)              |     5 |     1 | medium   |
| D26 | Requirement export drops styling on a block renamed to resolve a name collision                                                                              | packages/diagram-formats/src/mermaid/requirement/write.ts:65 (blockNames)                |     5 |     1 | low      |
| D27 | Mind map export misdiagnoses regenerated IDs when a shaped node reserves a positional ID                                                                     | packages/diagram-formats/src/mermaid/mindmap/write.ts:46 (writeMindmap)                  |     6 |     1 | low      |
| D28 | Packet export discards an explicit row-width setting of 32                                                                                                   | packages/diagram-formats/src/mermaid/packet/write.ts:12 (bitsPerRow)                     |     6 |     1 | low      |
| D29 | Requirement export silently renames boxes with matching visible names                                                                                        | packages/diagram-formats/src/mermaid/requirement/write.ts:65 (blockNames)                |     6 |     1 | low      |
