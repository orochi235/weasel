# diagram-formats.mermaid.common: saturation

Repeated blind reviews of the area `diagram-formats.mermaid.common` (9 files, 784 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report diagram-formats.mermaid.common` rewrites this file from the ledger.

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
| claude      | Chao2     |        12 |        2 |        2.9 |    0.9 |    84.6% |       – |
| all sources | Chao2     |        14 |        3 |        1.0 |    2.8 |    92.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                                                                                  | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | An explicitly blank ER entity name turns into the entity ID on round trip because the parser drops the quoted empty alias                   | packages/diagram-formats/src/mermaid/er/parse.ts:61                                                                                    |     1 |     1 | –        |
| D2  | Gantt writer leaves ';' unescaped in names, titles and sections, and '#'/';' raw in task ids, so Mermaid's gantt lexer cuts the token short | packages/diagram-formats/src/mermaid/common/text.ts:47 (spelledLine); packages/diagram-formats/src/mermaid/gantt/write.ts:56 (taskIds) |     – |     0 | low      |
| D3  | mermaidIds treats flowchart keywords case-insensitively, so End, Graph and Style nodes are needlessly renamed                               | packages/diagram-formats/src/mermaid/common/text.ts:76 (mermaidIds)                                                                    |     – |     0 | low      |
