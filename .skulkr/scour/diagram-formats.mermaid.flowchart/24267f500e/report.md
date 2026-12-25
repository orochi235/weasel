# diagram-formats.mermaid.flowchart: saturation

Repeated blind reviews of the area `diagram-formats.mermaid.flowchart` (3 files, 780 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D8 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.13. `skulkr scour report diagram-formats.mermaid.flowchart` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.27 |    $0.04 |     7.2 |
|   3 | codex  |        5 |   3 |       14 |  12 |   2 |       38.0 |   24.0 |    64.3% | $0.26 |    $0.05 |     1.2 |
|   4 | codex  |        8 |   4 |       18 |  14 |   2 |       54.8 |   36.8 |    53.3% | $0.29 |    $0.05 |     1.1 |
|   5 | codex  |       10 |   3 |       21 |  12 |   6 |       30.6 |    9.6 |    28.2% | $0.30 |    $0.06 |     1.2 |
|   6 | codex  |        7 |   0 |       21 |  10 |   6 |       27.9 |    6.9 |    19.7% | $0.31 |    $0.07 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       20 |       25.4 |    5.4 |    16.9% |       – |
| all sources | Chao2     |        19 |       26 |        6.0 |   11.4 |    24.5% |       – |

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
| D7  | Statement keywords swallow outgoing links from nodes whose id is the same word as the keyword                                               | packages/diagram-formats/src/mermaid/flowchart/lex.ts:175 (word)                  |     2 |     2 | medium   |
| D8  | A labeled link can consume its closing arrow from the next line                                                                             | packages/diagram-formats/src/mermaid/flowchart/lex.ts:48 (linkText)               |     2 |     5 | low      |
| D9  | Tabs around quoted labels cause rejections or become part of the label                                                                      | packages/diagram-formats/src/mermaid/flowchart/lex.ts:214 (delimited)             |     2 |     2 | low      |
| D10 | Combining marks in ordinary Unicode identifiers stop tokenization                                                                           | packages/diagram-formats/src/mermaid/flowchart/lex.ts:46 (word)                   |     2 |     4 | medium   |
| D11 | Subgraph title brackets do not protect semicolons from statement splitting                                                                  | packages/diagram-formats/src/mermaid/flowchart/lex.ts:186 (statementEnd)          |     2 |     1 | medium   |
| D12 | A missing header direction can hide an invalid statement on the header line                                                                 | packages/diagram-formats/src/mermaid/flowchart/parse.ts:100 (parseFlowchart)      |     2 |     1 | low      |
| D13 | Carriage-return input gets inconsistent line numbers at EOF                                                                                 | packages/diagram-formats/src/mermaid/flowchart/parse.ts:88 (parseFlowchart)       |     2 |     3 | low      |
| D14 | Nested subgraphs with a repeated title are merged and lose their hierarchy                                                                  | packages/diagram-formats/src/mermaid/flowchart/parse.ts:142 (keywordStmt)         |     2 |     1 | medium   |
| D15 | Edge metadata detection drops an actual endpoint when its id matches a named edge                                                           | packages/diagram-formats/src/mermaid/flowchart/read.ts:71 (mention)               |     2 |     2 | medium   |
| D16 | A node and subgraph with the same id leak inline classes to each other                                                                      | packages/diagram-formats/src/mermaid/flowchart/read.ts:91 (mention)               |     2 |     1 | medium   |
| D17 | Multiline Markdown labels prevent the whole chart from importing                                                                            | packages/diagram-formats/src/mermaid/flowchart/lex.ts:238 (MermaidLexer.shape)    |     3 |     4 | medium   |
| D18 | A link-style dash list with escaped commas loses the dash override                                                                          | packages/diagram-formats/src/mermaid/flowchart/parse.ts:76 (statementOf)          |     3 |     2 | medium   |
| D19 | Classes assigned to named edges have no effect                                                                                              | packages/diagram-formats/src/mermaid/flowchart/read.ts:238 (readFlowchart)        |     3 |     3 | medium   |
| D20 | Extra brackets in unquoted subgraph titles silently change the subgraph ID                                                                  | packages/diagram-formats/src/mermaid/flowchart/parse.ts:61 (SUBGRAPH)             |     4 |     1 | low      |
| D21 | A plain edge reference to a renamed subgraph points at its namesake node                                                                    | packages/diagram-formats/src/mermaid/flowchart/read.ts:155 (walk)                 |     4 |     2 | medium   |
| D22 | An opening quote in an edge label does not require a closing quote                                                                          | packages/diagram-formats/src/mermaid/flowchart/lex.ts:292 (linkText)              |     4 |     1 | low      |
| D23 | A linkStyle index that matches no link is silently ignored                                                                                  | packages/diagram-formats/src/mermaid/flowchart/read.ts:238 (readFlowchart)        |     4 |     2 | low      |
| D24 | Longer labeled dotted links close at the last dot and leak earlier dots into the label                                                      | packages/diagram-formats/src/mermaid/flowchart/lex.ts:294 (linkText)              |     5 |     1 | low      |
| D25 | Keyword statements consume directives that the lexer otherwise counts                                                                       | packages/diagram-formats/src/mermaid/flowchart/lex.ts:176 (word)                  |     5 |     1 | low      |
| D26 | Later node metadata blocks discard earlier fields on the same mention                                                                       | packages/diagram-formats/src/mermaid/flowchart/parse.ts:162 (nodeRef)             |     5 |     1 | low      |
