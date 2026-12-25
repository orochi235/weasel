# diagram-formats.mermaid.common: saturation

Repeated blind reviews of the area `diagram-formats.mermaid.common` (13 files, 784 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.13. `skulkr scour report diagram-formats.mermaid.common` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        8 |   8 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $0.28 |    $0.05 |     1.1 |
|   3 | codex  |       14 |   6 |       15 |   7 |   8 |       17.0 |    2.0 |    14.2% | $0.29 |    $0.05 |     1.2 |
|   4 | codex  |       10 |   3 |       18 |   8 |   5 |       22.8 |    4.8 |    17.1% | $0.28 |    $0.06 |     1.1 |
|   5 | codex  |        9 |   4 |       22 |  11 |   4 |       34.1 |   12.1 |    22.2% | $0.33 |    $0.06 |     1.4 |
|   6 | codex  |        9 |   1 |       23 |  11 |   5 |       33.1 |   10.1 |    18.3% | $0.32 |    $0.07 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       22 |       30.0 |    8.0 |    16.0% |       – |
| all sources | Chao2     |        19 |       25 |        6.0 |   16.0 |    23.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                                                                                  | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | An explicitly blank ER entity name turns into the entity ID on round trip because the parser drops the quoted empty alias                   | packages/diagram-formats/src/mermaid/er/parse.ts:61                                                                                    |     1 |     1 | –        |
| D2  | Gantt writer leaves ';' unescaped in names, titles and sections, and '#'/';' raw in task ids, so Mermaid's gantt lexer cuts the token short | packages/diagram-formats/src/mermaid/common/text.ts:47 (spelledLine); packages/diagram-formats/src/mermaid/gantt/write.ts:56 (taskIds) |     – |     0 | low      |
| D3  | mermaidIds treats flowchart keywords case-insensitively, so End, Graph and Style nodes are needlessly renamed                               | packages/diagram-formats/src/mermaid/common/text.ts:76 (mermaidIds)                                                                    |     – |     0 | low      |
| D4  | Configuration values in unrelated sections override Mermaid diagram settings                                                                | packages/diagram-formats/src/mermaid/common/setting.ts:27 (settingOf)                                                                  |     2 |     5 | medium   |
| D5  | YAML comments become part of front matter titles                                                                                            | packages/diagram-formats/src/mermaid/common/header.ts:23 (frontTitle)                                                                  |     2 |     4 | medium   |
| D6  | YAML-escaped metadata quotes can truncate a node label at a brace                                                                           | packages/diagram-formats/src/mermaid/common/meta.ts:21 (metaEnd)                                                                       |     2 |     4 | medium   |
| D7  | Whitespace within a class assignment list loses styles on later nodes                                                                       | packages/diagram-formats/src/mermaid/common/styles.ts:169 (StyleSheet.statement)                                                       |     2 |     2 | medium   |
| D8  | Escaped commas in dash arrays truncate the dash pattern                                                                                     | packages/diagram-formats/src/mermaid/common/styles.ts:17 (splitTop)                                                                    |     2 |     5 | medium   |
| D9  | Quoted ER entity names are rejected in declarations and relationships                                                                       | packages/diagram-formats/src/mermaid/er/parse.ts:33 (parseErDiagram)                                                                   |     2 |     4 | medium   |
| D10 | An ER export consumes the first field as the entity name when rows have no name row                                                         | packages/diagram-formats/src/mermaid/er/write.ts:23 (entityParts)                                                                      |     2 |     2 | medium   |
| D11 | Flowchart coverage misses silently replaced explicit edge IDs                                                                               | packages/diagram-formats/src/mermaid/flowchart/coverage.ts:20 (FLOWCHART_COVERAGE)                                                     |     2 |     2 | medium   |
| D12 | A directive can set packet width through a different key                                                                                    | packages/diagram-formats/src/mermaid/common/setting.ts:36 (settingOf)                                                                  |     3 |     2 | medium   |
| D13 | Escaped quotes truncate GitGraph's initial branch name                                                                                      | packages/diagram-formats/src/mermaid/common/setting.ts:36 (settingOf)                                                                  |     3 |     4 | medium   |
| D14 | A UTF-8 BOM hides Mermaid front matter                                                                                                      | packages/diagram-formats/src/mermaid/common/header.ts:30 (frontMatter)                                                                 |     3 |     1 | low      |
| D15 | Entity-like text with digits changes on export and reimport                                                                                 | packages/diagram-formats/src/mermaid/common/text.ts:107 (mermaidEscaped)                                                               |     3 |     4 | medium   |
| D16 | Markdown labels lose literal double underscores inside code                                                                                 | packages/diagram-formats/src/mermaid/common/text.ts:8 (textLines)                                                                      |     3 |     1 | medium   |
| D17 | Flowchart cluster rows return as part of the title                                                                                          | packages/diagram-formats/src/mermaid/flowchart/coverage.ts:25 (FLOWCHART_COVERAGE)                                                     |     3 |     1 | medium   |
| D18 | ER import rejects the documented single-line attribute block                                                                                | packages/diagram-formats/src/mermaid/er/parse.ts:34 (parseErDiagram)                                                                   |     4 |     2 | medium   |
| D19 | ER coverage promises separate header fields that export merges                                                                              | packages/diagram-formats/src/mermaid/er/coverage.ts:11 (ER_COVERAGE)                                                                   |     4 |     1 | low      |
| D20 | Flowchart coverage does not report that page-wide edge width is lost on export                                                              | packages/diagram-formats/src/mermaid/flowchart/coverage.ts:21 (FLOWCHART_COVERAGE)                                                     |     4 |     1 | medium   |
| D21 | ER imports reject accented and other non-ASCII entity identifiers                                                                           | packages/diagram-formats/src/mermaid/er/parse.ts:33 (parseErDiagram)                                                                   |     5 |     1 | medium   |
| D22 | A node cannot clear an inherited dash with stroke-dasharray none                                                                            | packages/diagram-formats/src/mermaid/common/styles.ts:59 (dashOf)                                                                      |     5 |     1 | low      |
| D23 | Flowchart export silently drops collapsed state on nodes without header rows                                                                | packages/diagram-formats/src/mermaid/flowchart/coverage.ts:12 (FLOWCHART_COVERAGE)                                                     |     5 |     1 | low      |
| D24 | ER export silently renames IDs read from Mermaid                                                                                            | packages/diagram-formats/src/mermaid/er/coverage.ts:8 (ER_COVERAGE)                                                                    |     5 |     1 | low      |
| D25 | A class statement with multiple classes applies none of them                                                                                | packages/diagram-formats/src/mermaid/common/styles.ts:175 (StyleSheet.statement)                                                       |     6 |     1 | medium   |
