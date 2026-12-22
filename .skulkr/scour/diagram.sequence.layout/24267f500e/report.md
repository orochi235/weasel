# diagram.sequence.layout: saturation

Repeated blind reviews of the area `diagram.sequence.layout` (8 files, 833 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.10. `skulkr scour report diagram.sequence.layout` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.1 |
|   2 | codex  |       10 |  10 |       12 |  12 |   0 |       45.0 |   33.0 |    84.6% | $0.48 |    $0.05 |     1.8 |
|   3 | codex  |        6 |   0 |       12 |   6 |   6 |       14.0 |    2.0 |    16.7% | $0.42 |    $0.09 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       10 |       10.7 |    0.7 |     6.3% |       – |
| all sources | Chao2     |         4 |       12 |        3.0 |    2.3 |    20.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                 | where                                                       | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------|------:|------:|----------|
| D1  | Participant-box label wider than its box overflows the box and the reported sequence bounds                            | packages/diagram/src/sequence/layout.ts:78                  |     1 |     1 | low      |
| D2  | Sequence bounds omit autonumber badge rectangles, so a wide badge on the rightmost sender overflows the reported width | packages/diagram/src/sequence/layout.ts:85                  |     1 |     1 | low      |
| D3  | Two wide neighboring participant boxes can overlap                                                                     | packages/diagram/src/sequence/columns.ts:70 (boxLabelNeeds) |     2 |     2 | medium   |
| D4  | Rebuilding can silently switch which activation is selected                                                            | packages/diagram/src/sequence/commit.ts:41 (rebuild)        |     2 |     2 | medium   |
| D5  | Clearing an already default participant label records a no-op edit                                                     | packages/diagram/src/sequence/edit.ts:179 (setSequenceText) |     2 |     1 | low      |
| D6  | Rotated diagrams leave their grab regions at unrotated coordinates                                                     | packages/diagram/src/sequence/layer.ts:75 (moved)           |     2 |     2 | medium   |
| D7  | Nested fragments can protrude past the diagram's declared left edge                                                    | packages/diagram/src/sequence/layout.ts:86 (sequenceLayout) |     2 |     2 | medium   |
| D8  | Deeply nested activation bars can extend beyond the diagram's right edge                                               | packages/diagram/src/sequence/layout.ts:86 (sequenceLayout) |     2 |     1 | low      |
| D9  | A press on a message number can miss the message                                                                       | packages/diagram/src/sequence/layer.ts:78 (messageReach)    |     2 |     1 | low      |
| D10 | Autonumber badges can overlap self-message labels                                                                      | packages/diagram/src/sequence/columns.ts:41 (needsOf)       |     2 |     2 | medium   |
| D11 | Sequence measurement treats Unicode line separators as inline characters                                               | packages/diagram/src/sequence/metrics.ts:67 (seqMeasure)    |     2 |     1 | low      |
| D12 | Editing a sequence can discard its custom font                                                                         | packages/diagram/src/sequence/commit.ts:32 (rebuild)        |     2 |     2 | medium   |
