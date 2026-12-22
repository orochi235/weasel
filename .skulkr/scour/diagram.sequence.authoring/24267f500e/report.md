# diagram.sequence.authoring: saturation

Repeated blind reviews of the area `diagram.sequence.authoring` (7 files, 954 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.08. `skulkr scour report diagram.sequence.authoring` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   1 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.1 |
|   2 | codex  |        9 |   9 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.40 |    $0.05 |     1.2 |
|   3 | codex  |        9 |   4 |       15 |  10 |   5 |       21.7 |    6.7 |    33.3% | $0.39 |    $0.06 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       13 |       16.2 |    3.2 |    19.8% |       – |
| all sources | Chao2     |         4 |       16 |        3.0 |    6.3 |    32.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                           | where                                                                          | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Adding a box that regroups participants leaves a surviving box with non-contiguous members, so its span straddles the new box's columns          | packages/diagram/src/sequence/author.ts:103                                    |     1 |     1 | medium   |
| D2  | Inserting a fragment checks only the outer fragment ID, so nested descendants can reuse existing IDs                                             | packages/diagram/src/sequence/authorSteps.ts:54                                |     – |     0 | medium   |
| D3  | Adding a fragment section at index 0 inserts it at index 1 because the index is clamped to a minimum of one, contrary to its documented contract | packages/diagram/src/sequence/authorSteps.ts:207                               |     1 |     1 | low      |
| D4  | An endpoint preview reverses which end carries the arrowhead after the pointer crosses the fixed end                                             | packages/diagram/src/sequence/actions.ts:104 (previewOf)                       |     2 |     2 | medium   |
| D5  | Self-message endpoint drags leave the preview stationary                                                                                         | packages/diagram/src/sequence/actions.ts:100 (previewOf)                       |     2 |     2 | medium   |
| D6  | A lost message's cross stays at the old destination while it is dragged                                                                          | packages/diagram/src/sequence/actions.ts:100 (previewOf)                       |     2 |     1 | medium   |
| D7  | Releasing an edit drag can overwrite changes made after the press                                                                                | packages/diagram/src/sequence/actions.ts:139 (createSequenceDragAction)        |     2 |     1 | medium   |
| D8  | Sequence authoring reads rotated roots as unrotated rectangles                                                                                   | packages/diagram/src/sequence/authorPlace.ts:22 (sequenceAt)                   |     2 |     1 | medium   |
| D9  | Drawing a new row can overwrite changes made during the drag                                                                                     | packages/diagram/src/sequence/authorDrags.ts:47 (authorDrag)                   |     2 |     2 | medium   |
| D10 | A same-lifeline note drag previews an over-note even when it will place a side note                                                              | packages/diagram/src/sequence/authorDrags.ts:123 (createDrawNoteAction)        |     2 |     2 | medium   |
| D11 | Duplicate mark references can delete an unselected message                                                                                       | packages/diagram/src/sequence/authorSteps.ts:167 (removeMarks)                 |     2 |     2 | medium   |
| D12 | Lifeline marks sharing a row make later insertion slots unreachable                                                                              | packages/diagram/src/sequence/authorPlace.ts:58 (slotNear)                     |     2 |     1 | medium   |
| D13 | Grabbing a participant head off-center changes the reorder threshold                                                                             | packages/diagram/src/sequence/actions.ts:80 (proposed)                         |     3 |     1 | medium   |
| D14 | A side note silently discards a supplied span endpoint                                                                                           | packages/diagram/src/sequence/authorSteps.ts:118 (insertNote)                  |     3 |     1 | low      |
| D15 | Copying an existing message's arrow can prevent insertion                                                                                        | packages/diagram/src/sequence/authorSteps.ts:96 (insertMessage)                |     3 |     1 | medium   |
| D16 | The Participant tool starts a new sequence on top of a locked sequence                                                                           | packages/diagram/src/sequence/authorActions.ts:82 (createAddParticipantAction) |     3 |     1 | medium   |
