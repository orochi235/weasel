# diagram-formats.mermaid.gantt: saturation

Repeated blind reviews of the area `diagram-formats.mermaid.gantt` (8 files, 884 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.33. `skulkr scour report diagram-formats.mermaid.gantt` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        6 |   6 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.35 |    $0.07 |     1.3 |
|   3 | codex  |        8 |   5 |       12 |  10 |   2 |       28.7 |   16.7 |    59.5% | $0.38 |    $0.07 |     1.5 |
|   4 | codex  |        8 |   1 |       13 |   6 |   5 |       15.7 |    2.7 |    17.5% | $0.43 |    $0.10 |     2.2 |
|   5 | codex  |        7 |   1 |       14 |   6 |   5 |       16.9 |    2.9 |    15.7% | $0.37 |    $0.12 |     1.6 |
|   6 | codex  |       10 |   1 |       15 |   5 |   3 |       18.5 |    3.5 |    11.2% | $0.41 |    $0.14 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        19 |       24 |        6.0 |   17.1 |    23.6% |       – |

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
| D11 | Flowchart export discards the default connector width and dash pattern                                                                                       | packages/diagram-formats/src/mermaid/flowchart/write.ts:133 (MermaidWriter.styles)                                                                                                     |     2 |     5 | medium   |
| D12 | Mermaid dispatch mistakes accessibility metadata before a plot header for the diagram kind                                                                   | packages/diagram-formats/src/mermaid/format.ts:117 (kindOf)                                                                                                                            |     2 |     2 | medium   |
| D13 | GitGraph export collapses distinct branch names and commit IDs containing line breaks                                                                        | packages/diagram-formats/src/mermaid/gitgraph/write.ts:21 (spellings)                                                                                                                  |     2 |     4 | medium   |
| D14 | Gantt export writes comma-formatted dates as extra task fields                                                                                               | packages/diagram-formats/src/mermaid/gantt/write.ts:42 (taskItems)                                                                                                                     |     2 |     4 | medium   |
| D15 | GitGraph import takes a main branch name from unrelated configuration                                                                                        | packages/diagram-formats/src/mermaid/gitgraph/read.ts:22 (readMermaidGitGraph)                                                                                                         |     2 |     3 | low      |
| D16 | Flowchart export omits edge identifiers that require renaming                                                                                                | packages/diagram-formats/src/mermaid/flowchart/write.ts:54 (MermaidWriter.namedEdges)                                                                                                  |     2 |     2 | medium   |
| D17 | Flowchart export spells an ID shared by a node and an edge as an explicit edge ID that import cannot retain                                                  | packages/diagram-formats/src/mermaid/flowchart/write.ts:55 (namedEdges)                                                                                                                |     3 |     1 | low      |
| D18 | A DOT block comment after the graph header makes extensionless import select Mermaid                                                                         | packages/diagram-formats/src/mermaid/format.ts:109 (bracedBody)                                                                                                                        |     3 |     2 | medium   |
| D19 | Gantt export can turn a missing dependency into a dependency on an unrelated task                                                                            | packages/diagram-formats/src/mermaid/gantt/write.ts:58 (taskIds)                                                                                                                       |     3 |     3 | medium   |
| D20 | GitGraph export leaves references to generated commit IDs unresolved in Mermaid                                                                              | packages/diagram-formats/src/mermaid/gitgraph/write.ts:61 (commandLine)                                                                                                                |     3 |     3 | medium   |
| D21 | GitGraph export flattens line breaks in a main branch reference but preserves them in its declaration, so the two spellings differ                           | packages/diagram-formats/src/mermaid/gitgraph/write.ts:91 (writeMermaidGitGraph)                                                                                                       |     3 |     3 | medium   |
| D22 | Naming a Gantt dependency during export can change which task it follows                                                                                     | packages/diagram-formats/src/mermaid/gantt/write.ts:45 (taskItems)                                                                                                                     |     4 |     1 | medium   |
| D23 | Gantt export reports a dependency fallback even when another of the task's dependency targets survives                                                       | packages/diagram-formats/src/mermaid/gantt/write.ts:32 (writableIds)                                                                                                                   |     5 |     1 | low      |
| D24 | Gantt export can turn a duration into a calendar date on reimport                                                                                            | packages/diagram-formats/src/mermaid/gantt/write.ts:42 (taskItems)                                                                                                                     |     6 |     1 | low      |
