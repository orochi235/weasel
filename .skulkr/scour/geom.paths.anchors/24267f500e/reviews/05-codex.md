## An endpoint hit masks a nearby eligible segment
- where: packages/geom/src/paths/anchorEdits.ts:218 (segmentAt)
- scenario: For two open subpaths from (0,0) to (0,20) and from (-20,2) to (20,2), query (0,0) at 3 px tolerance. The vertical segment wins at its endpoint and is rejected, so the result is null even though the horizontal segment is 2 px away and well clear of both its endpoints.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchors.ts
- size: function
- cause: endpoint exclusion happens after choosing the single nearest segment
- confidence: sure

## Re-entering the displayed handle length can move the opposite handle
- where: packages/geom/src/paths/anchorFields.ts:120 (handleTarget)
- scenario: At (0,0), give a smooth anchor an out-handle at (0,10) and an in-handle at (0,-20). Reading outLength displays 10. Writing 10 reconstructs the out-handle with a tiny nonzero x from cos(-π/2), reports a change, and mirrors the in-handle to roughly (0,-10), substantially changing the neighboring curve.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: polar round trip precedes the no-op check
- confidence: sure

## Growing a selection preserves fractional anchor indices
- where: packages/geom/src/paths/anchorSelection.ts:49 (growAnchorSelection)
- scenario: On a two-anchor path, grow the selection [0.5]. The result still contains 0.5 even though no anchor has that index and anchorAt rejects it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: range-only index validation
- confidence: sure

## A mirrored bend on a two-anchor loop updates the wrong arc
- where: packages/geom/src/paths/anchorSymmetry.ts:266 (bendSegmentSymmetric)
- scenario: Make a closed lens with anchors (-10,0) and (10,0) and controls at (-5,-5), (5,-5) on the first arc and their y-reflections on the return arc. Reflect across y=0 and bend the first arc down. Both anchors are fixed and the handle pairing is swapped, but the next-anchor check says forward because both anchors follow each other. The bend averages reflected controls into the first arc itself, flattening it onto the axis while leaving the return arc untouched.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: segment direction inferred from adjacency alone
- confidence: sure

## Coincident anchors can hide a real symmetry
- where: packages/geom/src/paths/anchorSymmetry.ts:66 (anchorSymmetry)
- scenario: Reflect the compound path M0,0 L10,0 M0,0 L-10,0 through x=0. The two subpaths should exchange. The first coincident start is paired with itself before segment topology is checked, and the final segment check rejects the shape without trying the other start.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: greedy pairing commits before checking segment topology
- confidence: sure

## A single-anchor closed cubic cannot be hit or split
- where: packages/geom/src/paths/anchors.ts:270 (segmentEnds)
- scenario: Decode M0,0 C30,0 0,30 0,0 Z. The closing curve folds into one anchor with two handles, and anchorsToPath still draws the full loop. The segment lookup rejects its sole segment, so nearestSegmentT and segmentAt miss even a point on the curve and insertAnchorOnSegment refuses the split.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: closing segment requires two anchors even when a self-loop has handles
- confidence: sure

## Reversing a two-anchor closed path loses the reversal flag
- where: packages/geom/src/paths/anchorOrigins.ts:126 (runsBackward)
- scenario: Reverse a closed lens made of two cubic arcs with reverseSubpaths. The start and anchor order stay the same, but the handles switch sides and the contour runs backward. Both old anchors are each other's successor, so the forward test always wins and the origins omit reversed. Consumers that remap directional anchor data keep the original direction.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathStructure.ts
- size: design
- cause: direction inference ignores handle provenance when adjacency is ambiguous
- confidence: sure

## An implicit subpath start steals constraint identity from the earlier start
- where: packages/geom/src/paths/anchorOrigins.ts:58 (anchorPointIndices)
- scenario: On a command stream M0,0 L10,0 Z L20,0, decoding counts the implicit start of the second subpath as anchor 2. The indexed walk assigns both anchor 0 and anchor 2 point index 0. When anchorsBefore remaps constraints through an edit it builds a one-to-one lookup, overwriting anchor 0 with anchor 2. A constraint on anchor 0 can consequently disappear during an unrelated move.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathConstraints.ts
- size: design
- cause: encoded point indices are reused as identities for distinct editable anchors
- confidence: sure

## Moving a coincident cusp handle can break a detected mirror
- where: packages/geom/src/paths/anchorSymmetry.ts:46 (landing)
- scenario: Use a closed triangular contour with a cusp anchor at (0,0), both cusp handles at (0,5), and the other anchors at (10,10) and (-10,10) with no handles. Reflection across x=0 reverses the segments at the cusp, but both handle comparisons pass and landing records a same-side match. Moving the out-handle to (0,8) then leaves the in-handle at (0,5), so the edited contour loses its mirror.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ambiguous handle matches are settled before checking segment direction
- confidence: sure

## Symmetry detection ignores visible corner cuts
- where: packages/geom/src/paths/anchorSymmetry.ts:42 (landing)
- scenario: Give a square a positive round radius on only its top-left corner. Its decoded positions and handles pass reflection across the vertical center, so the edit tooling mirrors moves on the basis of a symmetry the drawn outline does not have.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: anchor matching ignores corner shape and setback
- confidence: sure

## Reversing a subpath can pull point data from a coincident anchor on another subpath
- where: packages/geom/src/paths/anchorOrigins.ts:170 (editAnchorSetTracked)
- scenario: Use M0,0 L10,0 M0,0 L0,10 with different point values on the two starts. Reverse only the second subpath using reverseSubpaths. It replaces the second start with a copy, and the position lookup sends it to point 0 instead of point 2. Its remapped value now comes from the untouched first subpath.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathStructure.ts
- size: design
- cause: copied anchors are identified by one global coordinate key
- confidence: sure

## A symmetry-locked numeric edit reports movement when nothing moves
- where: packages/geom/src/paths/anchorFields.ts:85 (writeAnchorField)
- scenario: Select a triangle's apex on the mirror axis x=0 and set its x to 10 under that reflection. The averaged delta is exactly zero, but translateEachSymmetric counts the valid anchor as a change and writeAnchorField returns true. The field action should disable an edit that would leave the path unchanged.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/anchorSymmetry.ts
- size: line
- cause: change detection counts valid targets before checking projected movement
- confidence: sure

## A selected mirror partner already at the typed value is moved away from it
- where: packages/geom/src/paths/anchorFields.ts:83 (writeAnchorField)
- scenario: On an open horizontal segment with endpoints at x=-10 and x=10, select both endpoints and type x=-10 with reflection through x=0 enabled. The left endpoint is omitted from deltas, allowing the right endpoint's mirrored delta to move it to x=10. The endpoints swap rather than both taking the entered value as explicitly selected anchors.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero-delta selections lose precedence over mirrored moves
- confidence: sure

## Files read

packages/geom/src/paths/anchorBrush.ts
packages/geom/src/paths/anchorEdits.ts
packages/geom/src/paths/anchorFields.ts
packages/geom/src/paths/anchorOrigins.ts
packages/geom/src/paths/anchorSelection.ts
packages/geom/src/paths/anchorSymmetry.ts
packages/geom/src/paths/anchorValues.ts
packages/geom/src/paths/anchors.ts

<!-- done: 13 findings, files read: 8 -->
