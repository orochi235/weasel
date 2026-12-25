# diagram.sequence.tools: saturation

Repeated blind reviews of the area `diagram.sequence.tools` (9 files, 1031 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report diagram.sequence.tools` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        7 |   7 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.33 |    $0.06 |     1.5 |
|   3 | codex  |        8 |   5 |       13 |  10 |   3 |       24.1 |   11.1 |    48.1% | $0.36 |    $0.06 |     1.7 |
|   4 | codex  |        5 |   2 |       15 |  11 |   2 |       37.7 |   22.7 |    46.7% | $0.32 |    $0.08 |     1.2 |
|   5 | codex  |        7 |   3 |       18 |  12 |   4 |       32.4 |   14.4 |    36.7% | $0.35 |    $0.08 |     1.5 |
|   6 | codex  |        6 |   2 |       20 |  13 |   3 |       43.5 |   23.5 |    35.0% | $0.31 |    $0.09 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       19 |       38.2 |   19.2 |    32.3% |       – |
| all sources | Chao2     |         7 |       20 |        6.0 |   24.1 |    35.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                                    | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|----------|
| D1  | Fragment min width ignores later section guard labels, so a long second guard overflows the frame and reported bounds                    | packages/diagram/src/sequence/rows.ts:211                                |     1 |     1 | low      |
| D2  | The first activation inside a fragment can start above the fragment's border                                                             | packages/diagram/src/sequence/rows.ts:180 (RowWalk.mark)                 |     2 |     5 | medium   |
| D3  | Tall notes reserve less text height than they measure, so their text overflows the row                                                   | packages/diagram/src/sequence/rows.ts:162 (RowWalk.note)                 |     2 |     4 | medium   |
| D4  | Selection can resolve a note to a message that has the same model ID                                                                     | packages/diagram/src/sequence/select.ts:24 (sequencePartNodeOf)          |     2 |     2 | medium   |
| D5  | Deleting a selected note can also delete an unrelated message that shares its ID                                                         | packages/diagram/src/sequence/select.ts:54 (removing)                    |     2 |     1 | medium   |
| D6  | Outer activation bars paint over the bars nested inside them                                                                             | packages/diagram/src/sequence/specs.ts:111 (participantSpecs)            |     2 |     1 | medium   |
| D7  | Activation marks leave insertion slots that can't be told apart                                                                          | packages/diagram/src/sequence/rows.ts:107 (RowWalk.steps)                |     2 |     1 | medium   |
| D8  | Deleting a repeated destruction can bring its cross back                                                                                 | packages/diagram/src/sequence/rows.ts:184 (RowWalk.mark)                 |     2 |     3 | medium   |
| D9  | A destroy mark can end a lifeline on an outgoing message                                                                                 | packages/diagram/src/sequence/rows.ts:146 (RowWalk.message)              |     3 |     1 | medium   |
| D10 | A fragment's tab ignores its custom fill                                                                                                 | packages/diagram/src/sequence/specs.ts:199 (fragmentSpecs)               |     3 |     2 | low      |
| D11 | A side note accepts multiple participants and silently drops all but the leftmost                                                        | packages/diagram/src/sequence/types.ts:46 (SeqNote)                      |     3 |     3 | low      |
| D12 | Deleting an unlocked sequence part can report an edit to a locked sequence                                                               | packages/diagram/src/sequence/select.ts:109 (createSequenceDeleteAction) |     3 |     1 | medium   |
| D13 | A newly opened activation can extend below its destruction cross                                                                         | packages/diagram/src/sequence/rows.ts:101 (RowWalk.close)                |     3 |     1 | low      |
| D14 | Starting an activation at a self-message's receiving end also shifts the message's sending end                                           | packages/diagram/src/sequence/rows.ts:124 (RowWalk.message)              |     4 |     1 | medium   |
| D15 | A participant creation placed after existing messages leaves those earlier messages attached to empty space where no lifeline exists yet | packages/diagram/src/sequence/rows.ts:52 (RowWalk.constructor)           |     4 |     1 | medium   |
| D16 | A destruction with no adjacent message is placed below unrelated later rows                                                              | packages/diagram/src/sequence/rows.ts:184 (RowWalk.mark)                 |     5 |     2 | medium   |
| D17 | Fragment and participant box borders drop their own dash and stroke width                                                                | packages/diagram/src/sequence/specs.ts:188 (fragmentSpecs)               |     5 |     1 | low      |
| D18 | A mixed Delete hands selection clearing to a callback meant for unrelated nodes                                                          | packages/diagram/src/sequence/select.ts:110 (createSequenceDeleteAction) |     5 |     1 | low      |
| D19 | A Delete that removes only sequence parts does not clear the selection, so the deleted operands stay selected                            | packages/diagram/src/sequence/select.ts:110 (createSequenceDeleteAction) |     6 |     1 | medium   |
| D20 | Clearing a participant head label that shows its default text leaves the old text in the scene                                           | packages/diagram/src/sequence/textEdit.ts:26 (useSequenceTextEdit)       |     6 |     1 | medium   |
