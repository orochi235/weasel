# diagram-formats.mermaid.gantt: saturation

Repeated blind reviews of the area `diagram-formats.mermaid.gantt` (10 files, 884 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report diagram-formats.mermaid.gantt` rewrites this file from the ledger.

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
| codex       | Chao2     |         2 |        3 |        4.5 |    1.5 |    50.0% |       – |
| claude      | Chao2     |        12 |        7 |       11.6 |    4.6 |    43.9% |       – |
| all sources | Chao2     |        14 |       10 |        1.0 |   13.0 |    56.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                       | where                                                                                                                                                                                  | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Journey export sanitizes actor names independently, collapsing distinct actors (e.g. "Design, QA" vs "Design QA") into one name                              | packages/diagram-formats/src/mermaid/journey/write.ts:56                                                                                                                               |     1 |     1 | –        |
| D2  | GitGraph export rewrites " to ' in branch names, so distinct branches collide and reimport rejects a duplicate branch                                        | packages/diagram-formats/src/mermaid/gitgraph/write.ts:13                                                                                                                              |     – |     0 | medium   |
| D3  | Flowchart style grouping spreads the existing ID array for each node, making it quadratic in a shared style group's size                                     | packages/diagram-formats/src/mermaid/flowchart/write.ts:116                                                                                                                            |     – |     0 | low      |
| D4  | gitGraph writer spells a main branch name containing " differently in front matter and in branch statements, so the file fails to read back                  | packages/diagram-formats/src/mermaid/gitgraph/write.ts:56 (frontLines)                                                                                                                 |     – |     0 | low      |
| D5  | A gitGraph directive that sets only the main branch is still warned as dropped when the branch name holds an apostrophe                                      | packages/diagram-formats/src/mermaid/gitgraph/read.ts:21 (directiveJson)                                                                                                               |     – |     0 | low      |
| D6  | Flowchart writer silently writes a path outline node as a rectangle, with no warning                                                                         | packages/diagram-formats/src/mermaid/flowchart/write.ts:69 (MermaidWriter.node)                                                                                                        |     – |     0 | medium   |
| D7  | Flowchart, block and architecture writers rename ids their own readers accept (node-1, 1, a.b)                                                               | packages/diagram-formats/src/mermaid/flowchart/write.ts:35 (MermaidWriter constructor); block/write.ts:40 (BlockWriter constructor); architecture/write.ts:28 (ArchWriter constructor) |     – |     0 | medium   |
| D8  | Flowchart writer writes an explicit solid dash (`dash: []`) as a dotted/dashed Mermaid line                                                                  | packages/diagram-formats/src/mermaid/flowchart/write.ts:94 (MermaidWriter.link)                                                                                                        |     – |     0 | medium   |
| D9  | Journey writer checks a title or section name for emptiness before stripping its syntax characters, so a name that is empty after stripping is still written | packages/diagram-formats/src/mermaid/journey/write.ts:47 (writeMermaidJourney; also :49)                                                                                               |     – |     0 | low      |
| D10 | Gantt writer emits a bare `section` or `title` line for an empty name                                                                                        | packages/diagram-formats/src/mermaid/gantt/write.ts:92 (writeMermaidGantt; settingLines:71)                                                                                            |     – |     0 | low      |
