# diagram-formats.mermaid.architecture: saturation

Repeated blind reviews of the area `diagram-formats.mermaid.architecture` (9 files, 835 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D11 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.33. `skulkr scour report diagram-formats.mermaid.architecture` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.13 |    $0.13 |     0.2 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.35 |    $0.04 |     1.6 |
|   3 | codex  |       10 |   3 |       14 |   7 |   7 |       16.3 |    2.3 |    16.7% | $0.39 |    $0.06 |     8.2 |
|   4 | codex  |        7 |   0 |       14 |   5 |   4 |       16.3 |    2.3 |    11.6% | $0.37 |    $0.09 |     1.6 |
|   5 | codex  |        7 |   1 |       15 |   6 |   2 |       22.2 |    7.2 |    14.7% | $0.29 |    $0.10 |     1.0 |
|   6 | codex  |        8 |   1 |       16 |   5 |   4 |       18.6 |    2.6 |     8.8% | $0.31 |    $0.12 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       16.6 |    1.6 |     6.3% |       – |
| all sources | Chao2     |        19 |       25 |        6.0 |    6.8 |    16.3% |       – |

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
| D11 | Architecture export silently loses compass ports on group endpoints                                                                  | packages/diagram-formats/src/mermaid/architecture/write.ts:91 (ArchWriter.edge)                                                                    |     2 |     5 | medium   |
| D12 | Custom junction sizes disappear on architecture export without a warning                                                             | packages/diagram-formats/src/mermaid/architecture/coverage.ts:9 (ARCHITECTURE_COVERAGE)                                                            |     2 |     3 | medium   |
| D13 | Architecture export strips nonbreaking spaces that import can preserve                                                               | packages/diagram-formats/src/mermaid/architecture/write.ts:20 (trimmed)                                                                            |     2 |     4 | low      |
| D14 | Dotted block identifiers beginning with `space` fail to parse                                                                        | packages/diagram-formats/src/mermaid/block/parse.ts:119 (LineReader.read)                                                                          |     2 |     2 | medium   |
| D15 | Blocks named `click` or `direction` can disappear during import                                                                      | packages/diagram-formats/src/mermaid/block/parse.ts:159 (block)                                                                                    |     2 |     1 | medium   |
| D16 | Nested `columns auto` leaves the previous column count active                                                                        | packages/diagram-formats/src/mermaid/block/read.ts:118 (BlockReader.walk)                                                                          |     2 |     5 | medium   |
| D17 | An explicit one-column span cannot replace an earlier span                                                                           | packages/diagram-formats/src/mermaid/block/read.ts:51 (BlockReader.block)                                                                          |     2 |     4 | medium   |
| D18 | Arrow declarations keep a previously declared non-rectangular outline                                                                | packages/diagram-formats/src/mermaid/block/read.ts:46 (BlockReader.block)                                                                          |     2 |     2 | low      |
| D19 | Multiline block link labels are flattened on export without a warning                                                                | packages/diagram-formats/src/mermaid/block/write.ts:145 (BlockWriter.link)                                                                         |     2 |     4 | medium   |
| D20 | C4 export suppresses style loss warnings for arbitrary bold or small rows                                                            | packages/diagram-formats/src/mermaid/c4/coverage.ts:21 (C4_COVERAGE)                                                                               |     2 |     5 | medium   |
| D21 | An architecture service whose ID looks like an accessibility statement has its outgoing edges silently dropped on import             | packages/diagram-formats/src/mermaid/architecture/parse.ts:35 (parseArchitecture)                                                                  |     3 |     1 | medium   |
| D22 | Block export can drop a node whose ID starts with `direction` or `click` followed by a Unicode letter                                | packages/diagram-formats/src/mermaid/block/write.ts:15 (BLOCK_ID)                                                                                  |     3 |     2 | medium   |
| D23 | Block export approximates a nonstandard edge width inherited from the document theme without a warning                               | packages/diagram-formats/src/mermaid/block/write.ts:136 (BlockWriter.link)                                                                         |     3 |     2 | low      |
| D24 | Block groups accept IDs that their own connectors cannot reference                                                                   | packages/diagram-formats/src/mermaid/block/parse.ts:139 (block)                                                                                    |     5 |     1 | low      |
| D25 | Architecture export silently turns routed fallback ports into fixed ports                                                            | packages/diagram-formats/src/mermaid/architecture/coverage.ts:28 (ARCHITECTURE_COVERAGE)                                                           |     6 |     1 | medium   |
