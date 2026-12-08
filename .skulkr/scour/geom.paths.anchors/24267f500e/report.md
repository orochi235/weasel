# geom.paths.anchors: saturation

Repeated blind reviews of the area `geom.paths.anchors` (8 files, 1506 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.17. `skulkr scour report geom.paths.anchors` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.02 |    $0.02 |     0.1 |
|   2 | codex  |       14 |  13 |       14 |  13 |   1 |       33.5 |   19.5 |    75.1% | $0.27 |    $0.02 |     2.2 |
|   3 | codex  |       11 |   1 |       15 |   5 |   9 |       15.9 |    0.9 |     6.9% | $0.21 |    $0.03 |     1.9 |
|   4 | codex  |       12 |   2 |       17 |   5 |   5 |       18.9 |    1.9 |     8.1% | $0.26 |    $0.04 |     2.5 |
|   5 | codex  |       13 |   1 |       18 |   4 |   4 |       19.6 |    1.6 |     5.3% | $0.31 |    $0.06 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        10 |       23 |        5.0 |    3.2 |     8.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                           | where                                                                             | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A closed curve with one anchor cannot be picked or split because closing-segment lookup requires at least two anchors.                           | packages/geom/src/paths/anchors.ts (foldClosingCurve, anchorsToPath, segmentEnds) |     1 |     5 | medium   |
| D2  | A nearer endpoint can hide an eligible segment under the pointer.                                                                                | packages/geom/src/paths/anchorEdits.ts:218 (segmentAt)                            |     2 |     2 | medium   |
| D3  | Re-entering a handle's length can resize its opposite handle.                                                                                    | packages/geom/src/paths/anchorFields.ts:121 (handleTarget)                        |     2 |     4 | medium   |
| D4  | A symmetric position field reports a change when the anchor stays put.                                                                           | packages/geom/src/paths/anchorFields.ts:85 (writeAnchorField)                     |     2 |     4 | medium   |
| D5  | Cutting at a coincident anchor carries values from the wrong subpath.                                                                            | packages/geom/src/paths/anchorOrigins.ts:170 (editAnchorSetTracked)               |     2 |     4 | medium   |
| D6  | An implicit first anchor aliases the first stored point.                                                                                         | packages/geom/src/paths/anchorOrigins.ts:49 (heldBy)                              |     2 |     3 | medium   |
| D7  | Reversing a closed two-anchor curve loses the reversal marker.                                                                                   | packages/geom/src/paths/anchorOrigins.ts:126 (runsBackward)                       |     2 |     4 | medium   |
| D8  | Shrinking a fully selected one-anchor closed loop clears it.                                                                                     | packages/geom/src/paths/anchorSelection.ts:31 (neighbors)                         |     2 |     2 | low      |
| D9  | A reflected pair of subpaths is rejected when they share an anchor.                                                                              | packages/geom/src/paths/anchorSymmetry.ts:65 (anchorSymmetry)                     |     2 |     4 | medium   |
| D10 | Coincident handles can be assigned the wrong sides by a reflection.                                                                              | packages/geom/src/paths/anchorSymmetry.ts:46 (landing)                            |     2 |     3 | medium   |
| D11 | Bending a two-arc oval updates the wrong arc under reflection.                                                                                   | packages/geom/src/paths/anchorSymmetry.ts:266 (bendSegmentSymmetric)              |     2 |     4 | medium   |
| D12 | Typing a position can move a selected partner off the value it already has.                                                                      | packages/geom/src/paths/anchorFields.ts:82 (writeAnchorField)                     |     2 |     3 | medium   |
| D13 | A symmetric handle field edit depends on selection iteration order.                                                                              | packages/geom/src/paths/anchorFields.ts:100 (writeAnchorField)                    |     2 |     1 | medium   |
| D14 | A path with asymmetric corner cuts is accepted as symmetric.                                                                                     | packages/geom/src/paths/anchorSymmetry.ts:42 (landing)                            |     2 |     2 | medium   |
| D15 | A press on a segment is rejected when it is outside the anchor hit radius.                                                                       | packages/geom/src/paths/anchorEdits.ts:224 (segmentAt)                            |     3 |     2 | medium   |
| D16 | Editing a closed curve overwrites the value at its closing endpoint.                                                                             | packages/geom/src/paths/anchorValues.ts:37 (anchorOriginsOf)                      |     4 |     1 | medium   |
| D17 | Deleting an open endpoint leaves a handle on the removed segment.                                                                                | packages/geom/src/paths/anchorEdits.ts:280 (deleteAnchorsAt)                      |     4 |     1 | medium   |
| D18 | Growing a selection preserves fractional anchor indices.                                                                                         | packages/geom/src/paths/anchorSelection.ts:49 (growAnchorSelection)               |     5 |     1 | low      |
| D19 | A fractional anchor index is accepted and splice truncates it, deleting a real anchor the caller did not identify                                | packages/geom/src/paths/anchorEdits.ts:51                                         |     – |     0 | medium   |
| D20 | Symmetry detection pairs anchor coordinates and handles without checking adjacency or endpoints, so it accepts a path whose edges are asymmetric | packages/geom/src/paths/anchorSymmetry.ts:49                                      |     – |     0 | medium   |
| D21 | writeAnchorField under syms applies a `by` handle entry twice when an anchor and its mirror image are both selected                              | packages/geom/src/paths/anchorFields.ts:93 (writeAnchorField)                     |     – |     0 | medium   |
| D22 | bendSegmentSymmetric throws when a grip names a subpath past the end, where bendSegment returns false                                            | packages/geom/src/paths/anchorSymmetry.ts:213 (flatOf, via bendSegmentSymmetric)  |     – |     0 | low      |
| D23 | anchorsToPath re-encodes far-moved anchors in float32 when `like` has no origin, losing precision                                                | packages/geom/src/paths/anchors.ts:178 (anchorsToPath)                            |     – |     0 | low      |
