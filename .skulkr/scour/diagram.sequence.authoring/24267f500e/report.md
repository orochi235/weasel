# diagram.sequence.authoring: saturation

Repeated blind reviews of the area `diagram.sequence.authoring` (7 files, 954 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D22 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr ledger report diagram.sequence.authoring` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   1 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.1 |
|   2 | codex  |        9 |   9 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.40 |    $0.05 |     1.2 |
|   3 | codex  |        9 |   4 |       15 |  10 |   5 |       21.7 |    6.7 |    33.3% | $0.39 |    $0.06 |     1.3 |
|   4 | codex  |        8 |   8 |       23 |  18 |   5 |       47.3 |   24.3 |    54.2% | $0.36 |    $0.06 |     2.8 |
|   5 | codex  |       10 |   8 |       31 |  24 |   7 |       63.9 |   32.9 |    55.1% | $0.52 |    $0.06 |     4.0 |
|   6 | codex  |        9 |   4 |       35 |  24 |  10 |       59.0 |   24.0 |    43.8% | $0.42 |    $0.06 |     3.0 |
|   7 | codex  |        6 |   1 |       36 |  25 |   6 |       80.6 |   44.6 |    43.7% | $0.39 |    $0.07 |     2.6 |
|   8 | codex  |       10 |   3 |       39 |  24 |  10 |       64.2 |   25.2 |    34.0% | $0.54 |    $0.08 |     5.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       24 |       39.7 |   15.7 |    27.6% |       – |
| all sources | Chao2     |         9 |       40 |        8.0 |   23.3 |    33.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                           | where                                                                                                                                 | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Adding a box that regroups participants leaves a surviving box with non-contiguous members, so its span straddles the new box's columns          | packages/diagram/src/sequence/author.ts:103                                                                                           |     1 |     1 | medium   |
| D2  | Inserting a fragment checks only the outer fragment ID, so nested descendants can reuse existing IDs                                             | packages/diagram/src/sequence/authorSteps.ts:54                                                                                       |     – |     0 | medium   |
| D3  | Adding a fragment section at index 0 inserts it at index 1 because the index is clamped to a minimum of one, contrary to its documented contract | packages/diagram/src/sequence/authorSteps.ts:207                                                                                      |     1 |     1 | low      |
| D4  | An endpoint preview reverses which end carries the arrowhead after the pointer crosses the fixed end                                             | packages/diagram/src/sequence/actions.ts:104 (previewOf)                                                                              |     2 |     2 | medium   |
| D5  | Self-message endpoint drags leave the preview stationary                                                                                         | packages/diagram/src/sequence/actions.ts:100 (previewOf)                                                                              |     2 |     2 | medium   |
| D6  | A lost message's cross stays at the old destination while it is dragged                                                                          | packages/diagram/src/sequence/actions.ts:100 (previewOf)                                                                              |     2 |     1 | medium   |
| D7  | Releasing an edit drag can overwrite changes made after the press                                                                                | packages/diagram/src/sequence/actions.ts:139 (createSequenceDragAction)                                                               |     2 |     1 | medium   |
| D8  | Sequence authoring reads rotated roots as unrotated rectangles                                                                                   | packages/diagram/src/sequence/authorPlace.ts:22 (sequenceAt)                                                                          |     2 |     1 | medium   |
| D9  | Drawing a new row can overwrite changes made during the drag                                                                                     | packages/diagram/src/sequence/authorDrags.ts:47 (authorDrag)                                                                          |     2 |     2 | medium   |
| D10 | A same-lifeline note drag previews an over-note even when it will place a side note                                                              | packages/diagram/src/sequence/authorDrags.ts:123 (createDrawNoteAction)                                                               |     2 |     2 | medium   |
| D11 | Duplicate mark references can delete an unselected message                                                                                       | packages/diagram/src/sequence/authorSteps.ts:167 (removeMarks)                                                                        |     2 |     2 | medium   |
| D12 | Lifeline marks sharing a row make later insertion slots unreachable                                                                              | packages/diagram/src/sequence/authorPlace.ts:58 (slotNear)                                                                            |     2 |     1 | medium   |
| D13 | Grabbing a participant head off-center changes the reorder threshold                                                                             | packages/diagram/src/sequence/actions.ts:80 (proposed)                                                                                |     3 |     1 | medium   |
| D14 | A side note silently discards a supplied span endpoint                                                                                           | packages/diagram/src/sequence/authorSteps.ts:118 (insertNote)                                                                         |     3 |     1 | low      |
| D15 | Copying an existing message's arrow can prevent insertion                                                                                        | packages/diagram/src/sequence/authorSteps.ts:96 (insertMessage)                                                                       |     3 |     1 | medium   |
| D16 | The Participant tool starts a new sequence on top of a locked sequence                                                                           | packages/diagram/src/sequence/authorActions.ts:82 (createAddParticipantAction)                                                        |     3 |     1 | medium   |
| D17 | A multi-column note forgets the intermediate lifelines it was drawn over                                                                         | packages/diagram/src/sequence/authorDrags.ts:157 (createDrawNoteAction)                                                               |     4 |     1 | medium   |
| D18 | Dropping a fragment onto its nearest internal slot silently cancels the move                                                                     | packages/diagram/src/sequence/actions.ts:94 (proposed)                                                                                |     4 |     2 | medium   |
| D19 | Activation bars stay behind when the fragment containing both ends is dragged                                                                    | packages/diagram/src/sequence/actions.ts:48 (carries)                                                                                 |     4 |     3 | medium   |
| D20 | Note, Mark and authoring drags can edit a sequence behind a locked one                                                                           | packages/diagram/src/sequence/authorPlace.ts:21 (sequenceAt)                                                                          |     4 |     4 | medium   |
| D21 | A drag anchored at a section's end can land in a different branch                                                                                | packages/diagram/src/sequence/authorDrags.ts:45 (slotAnchor)                                                                          |     4 |     3 | medium   |
| D22 | Reconnecting a message to its other endpoint previews a collapsing line instead of a loop                                                        | packages/diagram/src/sequence/actions.ts:124 (endPreview)                                                                             |     4 |     5 | medium   |
| D23 | Adding an earlier lifeline mark can silently undo an existing creation                                                                           | packages/diagram/src/sequence/authorSteps.ts:134 (insertMark)                                                                         |     4 |     1 | medium   |
| D24 | Wrapping with an empty run can create a fragment after a stationary press rebases to a different slot                                            | packages/diagram/src/sequence/authorDrags.ts:178 (createWrapFragmentAction)                                                           |     4 |     1 | low      |
| D25 | Returning a dragged message to its starting point can move it across an activation                                                               | packages/diagram/src/sequence/actions.ts:94 (proposed)                                                                                |     5 |     2 | medium   |
| D26 | An existing part's scene ID can collide with a freshly authored message                                                                          | packages/diagram/src/sequence/author.ts:24 (freshSeqId)                                                                               |     5 |     2 | medium   |
| D27 | Adding a box treats missing members of another box as columns                                                                                    | packages/diagram/src/sequence/author.ts:121 (outsideBoxes)                                                                            |     5 |     1 | low      |
| D28 | A drag anchored before a reused mark inserts at the wrong occurrence                                                                             | packages/diagram/src/sequence/authorDrags.ts:47 (slotAnchor)                                                                          |     5 |     1 | medium   |
| D29 | Fragment drag previews a frame over unrelated lifelines                                                                                          | packages/diagram/src/sequence/authorDrags.ts:182 (createWrapFragmentAction)                                                           |     5 |     2 | medium   |
| D30 | Mark-only sequences leave interior insertion slots with only a three-unit hit band                                                               | packages/diagram/src/sequence/authorPlace.ts:80 (slotNear)                                                                            |     5 |     4 | medium   |
| D31 | Custom arrows can request a second cross that rendering silently drops                                                                           | packages/diagram/src/sequence/authorSteps.ts:14 (SeqArrow)                                                                            |     5 |     1 | low      |
| D32 | An active drag can edit a replacement sequence that reuses the root ID                                                                           | packages/diagram/src/sequence/actions.ts:153 (createSequenceDragAction), packages/diagram/src/sequence/authorDrags.ts:75 (authorDrag) |     5 |     1 | medium   |
| D33 | Dragging a message row leaves its activation boundary behind in the preview                                                                      | packages/diagram/src/sequence/actions.ts:48 (carries)                                                                                 |     6 |     1 | low      |
| D34 | insertStep can author duplicate creations that insertMark rejects                                                                                | packages/diagram/src/sequence/authorSteps.ts:70 (insertStep)                                                                          |     6 |     1 | low      |
| D35 | Removing a participant leaves a note the README says is removed                                                                                  | packages/diagram/src/sequence/author.ts:57 (removeParticipant)                                                                        |     6 |     1 | low      |
| D36 | A message drag can preview an endpoint where the message cannot land                                                                             | packages/diagram/src/sequence/authorDrags.ts:134 (createDrawMessageAction)                                                            |     6 |     2 | medium   |
| D37 | insertStep accepts distinct caller-supplied message IDs whose derived scene node IDs collide, producing duplicate scene node IDs                 | packages/diagram/src/sequence/authorSteps.ts:70 (insertStep)                                                                          |     7 |     1 | medium   |
| D38 | A small vertical drag can reconnect a message endpoint on a densely activated lifeline                                                           | packages/diagram/src/sequence/actions.ts:90 (proposed)                                                                                |     8 |     1 | low      |
| D39 | Dragging a message can carry an unrelated participant or box that has the same ID                                                                | packages/diagram/src/sequence/actions.ts:48 (carries)                                                                                 |     8 |     1 | medium   |
| D40 | The Mark tool adds an invisible deactivation when no activation is open                                                                          | packages/diagram/src/sequence/authorSteps.ts:133 (insertMark)                                                                         |     8 |     1 | medium   |
