# diagram.sequence.layout: saturation

Repeated blind reviews of the area `diagram.sequence.layout` (11 files, 833 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D38 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.29. `skulkr ledger report diagram.sequence.layout` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.1 |
|   2 | codex  |       10 |  10 |       12 |  12 |   0 |       45.0 |   33.0 |    84.6% | $0.48 |    $0.05 |     1.8 |
|   3 | codex  |        6 |   0 |       12 |   6 |   6 |       14.0 |    2.0 |    16.7% | $0.42 |    $0.09 |     1.6 |
|   4 | codex  |        6 |   6 |       18 |  12 |   6 |       27.0 |    9.0 |    37.5% | $0.49 |    $0.08 |     3.2 |
|   5 | codex  |       11 |   5 |       23 |  11 |  12 |       27.0 |    4.0 |    20.3% | $0.57 |    $0.09 |     3.4 |
|   6 | codex  |        9 |   3 |       26 |  12 |  10 |       32.0 |    6.0 |    20.5% | $0.41 |    $0.10 |     2.4 |
|   7 | codex  |        8 |   2 |       28 |  13 |   8 |       37.1 |    9.1 |    20.7% | $0.44 |    $0.11 |     2.9 |
|   8 | codex  |       12 |   5 |       33 |  17 |   8 |       48.8 |   15.8 |    23.4% | $0.64 |    $0.11 |     4.5 |
|   9 | codex  |        9 |   9 |       42 |  26 |   8 |       79.6 |   37.6 |    33.1% | $0.55 |    $0.10 |     3.7 |
|  10 | codex  |        8 |   4 |       46 |  26 |  12 |       71.4 |   25.4 |    29.1% | $0.50 |    $0.10 |     3.4 |
|  11 | codex  |        9 |   3 |       49 |  26 |  12 |       74.6 |   25.6 |    26.4% | $0.49 |    $0.10 |     3.6 |
|  12 | codex  |        9 |   2 |       51 |  23 |  17 |       65.3 |   14.3 |    20.5% | $0.61 |    $0.11 |     4.0 |
|  13 | codex  |       10 |   1 |       52 |  23 |  13 |       70.8 |   18.8 |    19.3% | $0.60 |    $0.12 |     3.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       20 |       26.4 |    6.4 |    14.2% |       – |
| all sources | Chao2     |        14 |       52 |       13.0 |   18.9 |    19.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                 | where                                                            | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------|------:|------:|----------|
| D1  | Participant-box label wider than its box overflows the box and the reported sequence bounds                            | packages/diagram/src/sequence/layout.ts:78                       |     1 |     1 | low      |
| D2  | Sequence bounds omit autonumber badge rectangles, so a wide badge on the rightmost sender overflows the reported width | packages/diagram/src/sequence/layout.ts:85                       |     1 |     1 | low      |
| D3  | Two wide neighboring participant boxes can overlap                                                                     | packages/diagram/src/sequence/columns.ts:70 (boxLabelNeeds)      |     2 |     2 | medium   |
| D4  | Rebuilding can silently switch which activation is selected                                                            | packages/diagram/src/sequence/commit.ts:41 (rebuild)             |     2 |     2 | medium   |
| D5  | Clearing an already default participant label records a no-op edit                                                     | packages/diagram/src/sequence/edit.ts:179 (setSequenceText)      |     2 |     1 | low      |
| D6  | Rotated diagrams leave their grab regions at unrotated coordinates                                                     | packages/diagram/src/sequence/layer.ts:75 (moved)                |     2 |     2 | medium   |
| D7  | Nested fragments can protrude past the diagram's declared left edge                                                    | packages/diagram/src/sequence/layout.ts:86 (sequenceLayout)      |     2 |     2 | medium   |
| D8  | Deeply nested activation bars can extend beyond the diagram's right edge                                               | packages/diagram/src/sequence/layout.ts:86 (sequenceLayout)      |     2 |     1 | low      |
| D9  | A press on a message number can miss the message                                                                       | packages/diagram/src/sequence/layer.ts:78 (messageReach)         |     2 |     1 | low      |
| D10 | Autonumber badges can overlap self-message labels                                                                      | packages/diagram/src/sequence/columns.ts:41 (needsOf)            |     2 |     2 | medium   |
| D11 | Sequence measurement treats Unicode line separators as inline characters                                               | packages/diagram/src/sequence/metrics.ts:67 (seqMeasure)         |     2 |     1 | low      |
| D12 | Editing a sequence can discard its custom font                                                                         | packages/diagram/src/sequence/commit.ts:32 (rebuild)             |     2 |     2 | medium   |
| D13 | Message spacing lets a nested activation reverse a call's visible direction                                            | packages/diagram/src/sequence/columns.ts:65 (needsOf)            |     4 |     3 | medium   |
| D14 | Redo restores a discarded empty participant label to the scene                                                         | packages/diagram/src/sequence/commit.ts:174 (foldSequenceText)   |     4 |     5 | medium   |
| D15 | A message end's grab region covers the entire destruction cross it lands on                                            | packages/diagram/src/sequence/layer.ts:150 (createSequenceLayer) |     4 |     4 | medium   |
| D16 | Scrolling an ancestor leaves sequence presses at the unscrolled position                                               | packages/diagram/src/sequence/layer.ts:69 (collectSequences)     |     4 |     5 | medium   |
| D17 | An empty imported box reserves a header that never draws                                                               | packages/diagram/src/sequence/layout.ts:67 (sequenceLayout)      |     4 |     3 | low      |
| D18 | Resizing a rotated sequence moves the committed note away from its preview                                             | packages/diagram/src/sequence/commit.ts:96 (rebuild)             |     4 |     3 | medium   |
| D19 | A skipped message can move a created participant's head back to the top                                                | packages/diagram/src/sequence/columns.ts:40 (createdHeads)       |     5 |     1 | low      |
| D20 | A message endpoint on a lower sequence steals presses from the sequence drawn above it                                 | packages/diagram/src/sequence/layer.ts:150 (createSequenceLayer) |     5 |     1 | medium   |
| D21 | A hidden message can still be grabbed and reconnected                                                                  | packages/diagram/src/sequence/layer.ts:124 (regionsOf)           |     5 |     4 | medium   |
| D22 | Rebuilding a sequence unhides parts that were previously hidden                                                        | packages/diagram/src/sequence/commit.ts:93 (rebuild)             |     5 |     4 | medium   |
| D23 | Default text measurement leaves too little room for full-width labels                                                  | packages/diagram/src/sequence/metrics.ts:60 (seqMeasure)         |     5 |     1 | medium   |
| D24 | Large message numbers overlap the receiving lifeline because column spacing leaves too little room for the badge       | packages/diagram/src/sequence/columns.ts:65 (needsOf)            |     6 |     1 | low      |
| D25 | Reordering a message can silently cancel a participant's creation                                                      | packages/diagram/src/sequence/edit.ts:110 (moveStep)             |     6 |     2 | medium   |
| D26 | Reconnecting a message can silently cancel a participant's creation                                                    | packages/diagram/src/sequence/edit.ts:166 (reconnectMessage)     |     6 |     1 | medium   |
| D27 | A side note can cover its own participant's active bar                                                                 | packages/diagram/src/sequence/columns.ts:46 (noteNeeds)          |     7 |     1 | medium   |
| D28 | Editing a sequence can delete another scene node that depends on a retained part                                       | packages/diagram/src/sequence/commit.ts:93 (rebuild)             |     7 |     2 | medium   |
| D29 | Text folding can undo an unrelated scene edit                                                                          | packages/diagram/src/sequence/commit.ts:172 (foldSequenceText)   |     8 |     2 | medium   |
| D30 | A rebuild attempts to remove locked dependents that the lock preflight misses                                          | packages/diagram/src/sequence/layer.ts:59 (sequenceLocked)       |     8 |     1 | medium   |
| D31 | Message spacing can put a label across an active lifeline                                                              | packages/diagram/src/sequence/columns.ts:65 (needsOf)            |     8 |     1 | medium   |
| D32 | Nested frames can consume the entire left diagram margin                                                               | packages/diagram/src/sequence/layout.ts:98 (sequenceLayout)      |     8 |     1 | low      |
| D33 | A view can hit sequences on a scene layer it does not paint                                                            | packages/diagram/src/sequence/layer.ts:113 (regionsOf)           |     8 |     1 | medium   |
| D34 | Renumbering a surviving activation bar deletes its child annotations or throws                                         | packages/diagram/src/sequence/rebuild.ts:111 (rebuildParts)      |     9 |     3 | medium   |
| D35 | Renumbering an activation leaves its own dependencies behind                                                           | packages/diagram/src/sequence/rebuild.ts:103 (rebuildParts)      |     9 |     2 | medium   |
| D36 | A visible lost-message cross has no grip when its line is hidden                                                       | packages/diagram/src/sequence/layer.ts:158 (rootRegions)         |     9 |     3 | medium   |
| D37 | Saved destruction crosses with slashes in participant IDs lose their grip                                              | packages/diagram/src/sequence/layer.ts:149 (rootRegions)         |     9 |     3 | medium   |
| D38 | Overlapping sequence grips follow root layers instead of the parts' paint order                                        | packages/diagram/src/sequence/layer.ts:178 (drawnRoots)          |     9 |     5 | medium   |
| D39 | Copied lost-message lines and crosses are confused after reordering                                                    | packages/diagram/src/sequence/parts.ts:52 (partNodesOf)          |     9 |     5 | medium   |
| D40 | Moving an activation opener can strand its closing mark                                                                | packages/diagram/src/sequence/edit.ts:150 (moveStep)             |     9 |     1 | medium   |
| D41 | A new sequence part can overwrite an unrelated scene node                                                              | packages/diagram/src/sequence/rebuild.ts:117 (rebuildParts)      |     9 |     3 | medium   |
| D42 | Committing copied data discards standalone activation bar state                                                        | packages/diagram/src/sequence/rebuild.ts:27 (activationOpeners)  |     9 |     4 | medium   |
| D43 | Sequence parts behind a locked diagram still take presses                                                              | packages/diagram/src/sequence/layer.ts:208 (indexOf)             |    10 |     2 | medium   |
| D44 | Autonumber badges can be visible without a press target                                                                | packages/diagram/src/sequence/layer.ts:158 (rootRegions)         |    10 |     1 | low      |
| D45 | Deleting the first fragment section moves its label state to the next section                                          | packages/diagram/src/sequence/rebuild.ts:49 (partsKept)          |    10 |     2 | medium   |
| D46 | Moving a fragment can disable a previously effective participant creation                                              | packages/diagram/src/sequence/edit.ts:122 (keepingCreates)       |    10 |     3 | low      |
| D47 | Rebuild can throw while reordering a locked child outside the sequence's generated parts                               | packages/diagram/src/sequence/rebuild.ts:129 (rebuildParts)      |    11 |     2 | medium   |
| D48 | A raised sequence part loses its affordance when the view excludes the root's layer                                    | packages/diagram/src/sequence/layer.ts:180 (drawnRoots)          |    11 |     1 | medium   |
| D49 | Moving the only visible member can drop an imported participant box                                                    | packages/diagram/src/sequence/edit.ts:169 (settleBoxMembership)  |    11 |     1 | low      |
| D50 | A participant box can cover a column belonging to a different box                                                      | packages/diagram/src/sequence/layout.ts:78 (sequenceLayout)      |    12 |     1 | low      |
| D51 | A newly created head can cover nested activations on its left                                                          | packages/diagram/src/sequence/columns.ts:114 (needsOf)           |    12 |     1 | low      |
| D52 | Locking an unrelated direct child makes the entire sequence uneditable                                                 | packages/diagram/src/sequence/layer.ts:72 (sequenceLocked)       |    13 |     1 | medium   |
