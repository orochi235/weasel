# diagram-formats.mermaid.sequence: saturation

Repeated blind reviews of the area `diagram-formats.mermaid.sequence` (15 files, 1390 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.11. `skulkr scour report diagram-formats.mermaid.sequence` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        9 |   9 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.33 |    $0.05 |     1.1 |
|   3 | codex  |        9 |   5 |       15 |  11 |   4 |       25.1 |   10.1 |    42.5% | $0.40 |    $0.06 |     1.7 |
|   4 | codex  |       12 |   7 |       22 |  15 |   5 |       38.9 |   16.9 |    39.6% | $0.32 |    $0.05 |     1.2 |
|   5 | codex  |       10 |   0 |       22 |  11 |   5 |       31.7 |    9.7 |    21.9% | $0.37 |    $0.07 |     1.5 |
|   6 | codex  |       11 |   4 |       26 |  14 |   3 |       53.2 |   27.2 |    24.8% | $0.39 |    $0.08 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       25 |       47.5 |   22.5 |    22.9% |       – |
| all sources | Chao2     |         7 |       26 |        6.0 |   28.0 |    25.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                             | where                                                                                   | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Sankey export flattens endpoint names independently, so distinct names that differ only by line break vs space merge into one node | packages/diagram-formats/src/mermaid/sankey/write.ts:17                                 |     1 |     1 | –        |
| D2  | Messages from a participant named title become page titles                                                                         | packages/diagram-formats/src/mermaid/sequence/parse.ts:88 (readStatement)               |     2 |     4 | medium   |
| D3  | The word "as" inside a metadata alias breaks participant import                                                                    | packages/diagram-formats/src/mermaid/sequence/parse.ts:59 (declaration)                 |     2 |     5 | medium   |
| D4  | Transparent regions pick up the theme fill on import                                                                               | packages/diagram-formats/src/mermaid/sequence/read.ts:23 (colorAndLabel)                |     2 |     4 | medium   |
| D5  | Export moves nested state notes out of their composite                                                                             | packages/diagram-formats/src/mermaid/state/write.ts:154 (StateWriter.noteLines)         |     2 |     1 | medium   |
| D6  | Note connectors can turn a fork into a join on export                                                                              | packages/diagram-formats/src/mermaid/state/write.ts:53 (StateWriter.node)               |     2 |     1 | medium   |
| D7  | A blank title statement erases the XY chart title stored in front matter                                                           | packages/diagram-formats/src/mermaid/xychart/read.ts:22 (readMermaidXychart)            |     2 |     3 | low      |
| D8  | XY import warns that visible values are omitted                                                                                    | packages/diagram-formats/src/mermaid/xychart/read.ts:38 (readMermaidXychart)            |     2 |     1 | low      |
| D9  | Timeline period labels can become accessibility blocks on import                                                                   | packages/diagram-formats/src/mermaid/timeline/write.ts:32 (writeMermaidTimeline)        |     2 |     1 | low      |
| D10 | Sender activation moves to after the message on export                                                                             | packages/diagram-formats/src/mermaid/sequence/write.ts:142 (SequenceWriter.steps)       |     2 |     3 | medium   |
| D11 | Sequence header can consume a statement on the same line                                                                           | packages/diagram-formats/src/mermaid/sequence/parse.ts:153 (parseSequence)              |     3 |     2 | medium   |
| D12 | Notes declared inside composite states become top-level nodes on import                                                            | packages/diagram-formats/src/mermaid/state/read.ts:127 (StateReader.note)               |     3 |     3 | medium   |
| D13 | An alias declaration for a composite state is discarded on import                                                                  | packages/diagram-formats/src/mermaid/state/read.ts:78 (StateReader.walk)                |     3 |     4 | medium   |
| D14 | A value-axis bound set in the chart editor is discarded on XY chart export                                                         | packages/diagram-formats/src/mermaid/xychart/write.ts:27 (yAxisLine)                    |     3 |     1 | medium   |
| D15 | An unclosed quote in an XY chart category list becomes a category name                                                             | packages/diagram-formats/src/mermaid/xychart/parse.ts:39 (listItems)                    |     3 |     2 | low      |
| D16 | Sequence arrows silently turn synchronous open heads into asynchronous messages                                                    | packages/diagram-formats/src/mermaid/sequence/coverage.ts:34 (SEQUENCE_COVERAGE)        |     4 |     3 | medium   |
| D17 | Sequence export silently narrows multi-participant notes                                                                           | packages/diagram-formats/src/mermaid/sequence/write.ts:126 (noteOver)                   |     4 |     1 | low      |
| D18 | State export turns unlabeled nodes into visible identifier labels                                                                  | packages/diagram-formats/src/mermaid/state/write.ts:57 (node)                           |     4 |     1 | low      |
| D19 | Timeline export silently trims meaningful spaces from labels and events                                                            | packages/diagram-formats/src/mermaid/timeline/write.ts:32 (writeMermaidTimeline)        |     4 |     1 | low      |
| D20 | Bare xychart titles leave Mermaid entity escapes visible                                                                           | packages/diagram-formats/src/mermaid/xychart/parse.ts:70 (statementOf)                  |     4 |     1 | low      |
| D21 | Sequence export declares created participants in step order instead of their original column order                                 | packages/diagram-formats/src/mermaid/sequence/write.ts:106 (participants)               |     4 |     2 | medium   |
| D22 | Sequence box export silently discards later memberships                                                                            | packages/diagram-formats/src/mermaid/sequence/write.ts:80 (participants)                |     4 |     3 | medium   |
| D23 | Autonumber stop and resume statements fail to import                                                                               | packages/diagram-formats/src/mermaid/sequence/read.ts:135 (SequenceReader.numbering)    |     6 |     1 | medium   |
| D24 | A message whose sender id is hyphenated can be split at the wrong arrow                                                            | packages/diagram-formats/src/mermaid/sequence/parse.ts:47 (MESSAGE)                     |     6 |     1 | medium   |
| D25 | Leading spaces in a box label can make the exported label read as a color                                                          | packages/diagram-formats/src/mermaid/sequence/write.ts:99 (SequenceWriter.participants) |     6 |     1 | medium   |
| D26 | Exported state note lines can be consumed by the accessibility parser and lost                                                     | packages/diagram-formats/src/mermaid/state/write.ts:169 (StateWriter.noteLines)         |     6 |     1 | medium   |
