# diagram-formats.mermaid.c4Class: saturation

Repeated blind reviews of the area `diagram-formats.mermaid.c4Class` (9 files, 935 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D12 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report diagram-formats.mermaid.c4Class` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        7 |   7 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.30 |    $0.05 |     1.0 |
|   3 | codex  |        9 |   5 |       13 |   9 |   4 |       19.8 |    6.8 |    36.7% | $0.31 |    $0.06 |     1.4 |
|   4 | codex  |        8 |   3 |       16 |  10 |   3 |       28.5 |   12.5 |    33.3% | $0.32 |    $0.07 |     1.2 |
|   5 | codex  |        9 |   2 |       18 |  10 |   3 |       31.3 |   13.3 |    25.6% | $0.33 |    $0.08 |     1.2 |
|   6 | codex  |        9 |   2 |       20 |  11 |   2 |       45.2 |   25.2 |    23.3% | $0.33 |    $0.09 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       19 |       39.0 |   20.0 |    21.1% |       – |
| all sources | Chao2     |        19 |       27 |        6.0 |   30.9 |    23.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                         | where                                                                                                                                  | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Class export keeps a note's attachment only when the note is the connector source, so a class-to-note connector exports the note as standalone | packages/diagram-formats/src/mermaid/class/write.ts:70                                                                                 |     1 |     1 | –        |
| D2  | Class and ER writers silently drop a box's header rows, losing the class/entity name                                                           | packages/diagram-formats/src/mermaid/class/write.ts:20 (classParts)                                                                    |     – |     0 | medium   |
| D3  | C4 relationship technology given with an empty label comes back as the label after a round-trip                                                | packages/diagram-formats/src/mermaid/c4/write.ts:96 (C4Writer.rel), packages/diagram-formats/src/mermaid/c4/read.ts:114 (C4Reader.rel) |     – |     0 | low      |
| D4  | C4 reader accepts BiRel_U, BiRel_Back and RelIndex_Back, which the writer cannot produce, and reads BiRel_Back as one-way                      | packages/diagram-formats/src/mermaid/c4/read.ts:28 (REL), c4/read.ts:112 (C4Reader.rel)                                                |     – |     0 | low      |
| D5  | Class writer keeps extra name lines as members in one case and silently drops them in the other                                                | packages/diagram-formats/src/mermaid/class/write.ts:30 (classParts)                                                                    |     – |     0 | low      |
| D6  | A class name or label written as <<…>> reads back as an annotation, losing the name                                                            | packages/diagram-formats/src/mermaid/class/write.ts:28 (classParts)                                                                    |     – |     0 | low      |
| D7  | Class diagram note text loses an `&` that comes right before a backslash                                                                       | packages/diagram-formats/src/mermaid/class/write.ts:139 (ClassWriter.noteLines)                                                        |     – |     0 | low      |
| D8  | Class and ER writers drop a connector's dash pattern without a warning                                                                         | packages/diagram-formats/src/mermaid/class/write.ts:153 (writeClassDiagram); packages/diagram-formats/src/mermaid/er/write.ts:73       |     – |     0 | low      |
| D9  | C4 export can change a bracket-only relationship label into technology                                                                         | packages/diagram-formats/src/mermaid/c4/write.ts:92 (C4Writer.rel)                                                                     |     2 |     2 | medium   |
| D10 | C4 boundary export interprets ordinary bracketed titles as types                                                                               | packages/diagram-formats/src/mermaid/c4/write.ts:66 (C4Writer.boundary)                                                                |     2 |     3 | medium   |
| D11 | Compact class aggregation changes the source class ID                                                                                          | packages/diagram-formats/src/mermaid/class/parse.ts:37 (ClassParser.stmt)                                                              |     2 |     5 | medium   |
| D12 | Class members declared inside namespaces can escape to the root                                                                                | packages/diagram-formats/src/mermaid/class/read.ts:62 (ClassReader.walk)                                                               |     2 |     5 | medium   |
| D13 | A class note connector can lose its edge label without warning                                                                                 | packages/diagram-formats/src/mermaid/class/write.ts:82 (ClassWriter.constructor)                                                       |     2 |     5 | medium   |
| D14 | Collapsed class notes lose their hidden text on export                                                                                         | packages/diagram-formats/src/mermaid/class/write.ts:146 (ClassWriter.noteLines)                                                        |     2 |     1 | medium   |
| D15 | Class relation references reject generic arguments containing spaces                                                                           | packages/diagram-formats/src/mermaid/class/parse.ts:35 (ClassParser.stmt)                                                              |     2 |     1 | low      |
| D16 | C4 reader drops named values for fields it already represents                                                                                  | packages/diagram-formats/src/mermaid/c4/read.ts:68 (C4Reader.walk)                                                                     |     3 |     3 | medium   |
| D17 | C4 writer silently drops a rectangular outline when the stereotype requires a different shape                                                  | packages/diagram-formats/src/mermaid/c4/write.ts:50 (C4Writer.element)                                                                 |     3 |     1 | low      |
| D18 | Generics on classes declared implicitly by a relation disappear                                                                                | packages/diagram-formats/src/mermaid/class/parse.ts:35 (RELATION)                                                                      |     3 |     1 | medium   |
| D19 | An explicit down direction disappears on class diagram round-trip                                                                              | packages/diagram-formats/src/mermaid/class/write.ts:168 (writeClassDiagram)                                                            |     3 |     4 | low      |
| D20 | Positioned nodes lose explicit dimensions without a size warning                                                                               | packages/diagram-formats/src/mermaid/common/coverage.ts:37 (mermaidNode)                                                               |     3 |     4 | medium   |
| D21 | C4 styling macros silently discard colors given positionally                                                                                   | packages/diagram-formats/src/mermaid/c4/read.ts:125 (elementStyle and relStyle)                                                        |     4 |     2 | medium   |
| D22 | Nested generics break when the inner type starts with a non-ASCII letter                                                                       | packages/diagram-formats/src/mermaid/class/read.ts:28 (angled)                                                                         |     4 |     1 | medium   |
| D23 | On class export a multiline stereotype row takes the class name's place                                                                        | packages/diagram-formats/src/mermaid/class/write.ts:37 (classParts)                                                                    |     4 |     1 | low      |
| D24 | Explicit empty C4 element names become aliases                                                                                                 | packages/diagram-formats/src/mermaid/c4/read.ts:72 (C4Reader.walk)                                                                     |     5 |     1 | low      |
| D25 | Multiline class annotations are reimported as members                                                                                          | packages/diagram-formats/src/mermaid/class/write.ts:103 (ClassWriter.node)                                                             |     5 |     1 | low      |
| D26 | Class export silently discards the end markers of a connector that attaches a note                                                             | packages/diagram-formats/src/mermaid/class/write.ts:171 (writeClassDiagram)                                                            |     6 |     1 | medium   |
| D27 | C4 parser rejects macro calls wrapped across several lines                                                                                     | packages/diagram-formats/src/mermaid/c4/parse.ts:66 (block)                                                                            |     6 |     1 | medium   |
