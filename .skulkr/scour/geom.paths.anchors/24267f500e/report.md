# geom.paths.anchors: saturation

Repeated blind reviews of the area `geom.paths.anchors` (9 files, 1506 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D25 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr scour report geom.paths.anchors` rewrites this file from the ledger.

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
|   6 | codex  |        8 |   8 |       26 |  12 |   4 |       41.0 |   15.0 |    18.3% | $0.34 |    $0.05 |     1.6 |
|   7 | codex  |        6 |   0 |       26 |   6 |  10 |       27.5 |    1.5 |     6.0% | $0.30 |    $0.07 |     1.1 |
|   8 | codex  |        6 |   1 |       27 |   7 |   5 |       31.3 |    4.3 |     8.3% | $0.27 |    $0.07 |     1.0 |
|   9 | codex  |        7 |   2 |       29 |   8 |   6 |       33.7 |    4.7 |     8.7% | $0.32 |    $0.08 |     1.3 |
|  10 | codex  |        8 |   1 |       30 |   8 |   6 |       34.8 |    4.8 |     8.1% | $0.32 |    $0.09 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       15.2 |    3.2 |     9.1% |       – |
| all sources | Chao2     |        15 |       35 |       10.0 |    6.7 |     9.6% |       – |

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
| D24 | Segment picking discards a valid span when the closest span is excluded near its endpoint                                                        | packages/geom/src/paths/anchorEdits.ts:219 (segmentAt)                            |     6 |     5 | medium   |
| D25 | A selected handle already at the typed value can be overwritten by a symmetry image                                                              | packages/geom/src/paths/anchorFields.ts:99 (writeAnchorField)                     |     6 |     5 | medium   |
| D26 | Recreating coincident anchors can copy provenance from the wrong subpath                                                                         | packages/geom/src/paths/anchorOrigins.ts:234 (editAnchorSetTracked)               |     6 |     4 | medium   |
| D27 | Scissors replaces the original closing endpoint's data with the start point's data                                                               | packages/geom/src/paths/anchorEdits.ts:314 (openSubpathAt)                        |     6 |     5 | medium   |
| D28 | Reversal metadata is lost when surviving anchors are separated in the original walk                                                              | packages/geom/src/paths/anchorOrigins.ts:154 (runsBackward)                       |     6 |     1 | medium   |
| D29 | Symmetric handle edits report a change when the projection leaves every handle in place                                                          | packages/geom/src/paths/anchorSymmetry.ts:185 (moveHandlesSymmetric)              |     6 |     5 | low      |
| D30 | Reordering symmetric handle moves changes the target of an unselected handle                                                                     | packages/geom/src/paths/anchorSymmetry.ts:175 (moveHandlesSymmetric)              |     6 |     3 | medium   |
| D31 | A newly added seam handle inherits an old encoding-only control point                                                                            | packages/geom/src/paths/anchorOrigins.ts:63 (heldBy)                              |     6 |     2 | medium   |
| D32 | An explicit straight closing cubic loses its per-anchor endpoint values on an unrelated edit                                                     | packages/geom/src/paths/anchors.ts:142 (foldClosingCurve)                         |     8 |     1 | medium   |
| D33 | Splitting a closing cubic blends the new anchor's per-anchor data toward the opening anchor's data instead of the closing endpoint's own         | packages/geom/src/paths/anchorOrigins.ts:121 (blended)                            |     9 |     2 | medium   |
| D34 | Reversal loses handle provenance when an anchor's two handles have the same coordinates                                                          | packages/geom/src/paths/anchorOrigins.ts:224 (editAnchorSetTracked)               |     9 |     1 | medium   |
| D35 | Reversing a closed cubic leaves the seam's start and end values on the wrong sides                                                               | packages/geom/src/paths/anchorOrigins.ts:261 (writeTrackedAnchors)                |    10 |     1 | medium   |
