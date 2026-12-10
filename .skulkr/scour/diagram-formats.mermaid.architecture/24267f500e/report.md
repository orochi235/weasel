# diagram-formats.mermaid.architecture: saturation

Repeated blind reviews of the area `diagram-formats.mermaid.architecture` (6 files, 835 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report diagram-formats.mermaid.architecture` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.13 |    $0.13 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        2 |        2.5 |    0.5 |    33.3% |       – |
| claude      | Chao2     |        12 |        8 |       10.4 |    2.4 |    27.1% |       – |
| all sources | Chao2     |        14 |       10 |        1.0 |    5.6 |    37.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                                                                                                                              | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Architecture writer trims each label line, silently dropping internal indentation of multiline service labels without a loss warning | packages/diagram-formats/src/mermaid/architecture/write.ts:65                                                                                      |     1 |     1 | –        |
| D2  | Block parser accepts a dangling trailing link operator (`A B -->`) and creates an A → B edge instead of a syntax error               | packages/diagram-formats/src/mermaid/block/parse.ts:126                                                                                            |     – |     0 | low      |
| D3  | Block writer moves a group holding no blocks to the end of its row, shifting the grid on round-trip                                  | packages/diagram-formats/src/mermaid/block/write.ts:58 (BlockWriter.first / level)                                                                 |     – |     0 | low      |
| D4  | Architecture writer silently falls back to R/L for non-compass routedPorts                                                           | packages/diagram-formats/src/mermaid/architecture/write.ts:84 (ArchWriter.edge)                                                                    |     – |     0 | low      |
| D5  | Block reader accepts `columns 0` and `block:id:0` without a warning, and the writer then drops them                                  | packages/diagram-formats/src/mermaid/block/read.ts:121 (BlockReader.walk, columns branch)                                                          |     – |     0 | low      |
| D6  | Architecture and C4 writers drop the page direction without a warning                                                                | packages/diagram-formats/src/mermaid/architecture/write.ts:100 (writeArchitecture); packages/diagram-formats/src/mermaid/c4/write.ts:107 (writeC4) |     – |     0 | low      |
| D7  | Block parser reads a line with two link operators in a row followed by two blocks as a chain instead of rejecting it                 | packages/diagram-formats/src/mermaid/block/parse.ts:113 (LineReader.read)                                                                          |     – |     0 | low      |
| D8  | Block writer turns any dash pattern into Mermaid's dotted link without a warning                                                     | packages/diagram-formats/src/mermaid/block/write.ts:110 (BlockWriter.link)                                                                         |     – |     0 | low      |
| D9  | Block writer wrongly warns that a grid skip of 0 was dropped                                                                         | packages/diagram-formats/src/mermaid/block/write.ts:69 (BlockWriter.level → gridCount)                                                             |     – |     0 | low      |
| D10 | Block writer omits the id of a container whose id looks like an auto-generated `block-N`, so it reads back under a different id      | packages/diagram-formats/src/mermaid/block/write.ts:105 (BlockWriter.group)                                                                        |     – |     0 | low      |
