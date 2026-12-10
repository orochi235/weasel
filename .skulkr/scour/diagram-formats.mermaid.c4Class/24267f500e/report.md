# diagram-formats.mermaid.c4Class: saturation

Repeated blind reviews of the area `diagram-formats.mermaid.c4Class` (7 files, 935 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report diagram-formats.mermaid.c4Class` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| claude      | Chao2     |        12 |        7 |        8.4 |    1.4 |    18.9% |       – |
| all sources | Chao2     |        14 |        8 |        1.0 |    2.8 |    24.1% |       – |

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
