# diagram-formats.mermaid.flowchart: saturation

Repeated blind reviews of the area `diagram-formats.mermaid.flowchart` (3 files, 780 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report diagram-formats.mermaid.flowchart` rewrites this file from the ledger.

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
| claude      | Chao2     |        12 |        5 |        6.4 |    1.4 |    31.4% |       – |
| all sources | Chao2     |        14 |        6 |        1.0 |    2.8 |    38.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                             | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Flowchart import drops blank lines in multiline connector labels and joins the rest with spaces, silently flattening deliberate line breaks | packages/diagram-formats/src/mermaid/flowchart/read.ts:128                        |     1 |     1 | –        |
| D2  | Flowchart node metadata keys other than shape and label are dropped without a warning                                                       | packages/diagram-formats/src/mermaid/flowchart/read.ts:95 (MermaidReader.mention) |     – |     0 | low      |
| D3  | Lexer reads A--oB / A--xB as an open line to node oB instead of a circle/cross edge to B                                                    | packages/diagram-formats/src/mermaid/flowchart/lex.ts:59 (LINK)                   |     – |     0 | low      |
| D4  | Flowchart lexer splits A--text-->B (link text with no space after --) into three nodes instead of one labeled link                          | packages/diagram-formats/src/mermaid/flowchart/lex.ts:268 (MermaidLexer.link)     |     – |     0 | medium   |
| D5  | Flowchart reader drops every plain mention of a node whose id is also some link's id                                                        | packages/diagram-formats/src/mermaid/flowchart/read.ts:84 (MermaidReader.mention) |     – |     0 | medium   |
| D6  | Flowchart lexer cannot read a circle- or cross-ended link that has text between its dashes                                                  | packages/diagram-formats/src/mermaid/flowchart/lex.ts:265 (MermaidLexer.link)     |     – |     0 | low      |
