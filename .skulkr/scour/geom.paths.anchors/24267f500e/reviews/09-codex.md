## Numeric handle edits can overwrite selected handles already at the requested value
- where: packages/geom/src/paths/anchorFields.ts:99 (writeAnchorField)
- scenario: Select both ends of a half-turn-symmetric open cubic whose outgoing handles lie at x=2 and x=-2 (for a half-turn that preserves traversal, use two separate symmetric subpaths). Set outX to 2. The handle already at 2 is omitted from the explicit targets and the other handle's image writes it to -2, although both selected handles were asked to land at 2.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorFields.ts, packages/geom/src/paths/anchorSymmetry.ts
- size: function
- cause: unchanged explicit targets are treated as unselected
- confidence: sure

## An endpoint exclusion can hide another eligible segment
- where: packages/geom/src/paths/anchorEdits.ts:219 (segmentAt)
- scenario: On subpaths M0 0 L10 0 and M-10 2 L10 2, query at (0,0) with tolerance 3. The closest span is discarded because its endpoint is under the cursor, and the query returns null even though the second span is 2 pixels away and outside both endpoint exclusion disks.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorEdits.ts, packages/geom/src/paths/anchors.ts
- size: function
- cause: endpoint filter applied after choosing the winner
- confidence: sure

## Cutting at a curved seam overwrites the old end's per-anchor data
- where: packages/geom/src/paths/anchorOrigins.ts:261 (writeTrackedAnchors)
- scenario: Give M0 0 C10 0 10 10 0 10 C-5 10 -5 0 0 0 Z different vertex colors on its opening M and closing C endpoints, then cut at anchor 0 with the scissors. The new open path still has both endpoints, but the last endpoint inherits the opening color. The closing origin is used only when the writer emits the same flat anchor twice. The cut creates two distinct flat anchors, so both get the M origin.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorOrigins.ts, packages/geom/src/paths/anchorEdits.ts
- size: design
- cause: seam endpoint identity is tied to repeated serialization of one anchor
- confidence: sure

## Splitting a closing cubic blends toward the opening anchor's data
- where: packages/geom/src/paths/anchorOrigins.ts:121 (blended)
- scenario: On M0 0 C10 0 10 10 0 10 C-5 10 -5 0 0 0 Z with different colors on the M and last C endpoints, insert an anchor halfway through the closing cubic. The new color blends the previous C endpoint with the opening M even though the closing C endpoint has its own color and is the end of the split span.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorOrigins.ts
- size: function
- cause: wraparound provenance always reads the first anchor's opening point
- confidence: sure

## A newly added seam handle inherits the discarded straight-edge control's data
- where: packages/geom/src/paths/anchorOrigins.ts:63 (heldBy)
- scenario: Decode M0 0 L10 0 C10 0 0 0 0 0 Z. The decoder drops both endpoint controls of the straight closing edge. Bend that edge into a curve. The new handles take the discarded controls' origins and therefore their skin weights, even though the tracked edit contract says a new handle on an anchor without one takes its anchor's origin.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/anchorOrigins.ts
- size: function
- cause: indexed decoding preserves handles the geometry decoder discarded
- confidence: sure

## Reversal loses handle provenance when both handles have the same coordinates
- where: packages/geom/src/paths/anchorOrigins.ts:224 (editAnchorSetTracked)
- scenario: Reverse a two-anchor closed contour with copied anchors, where the two handles of one anchor coincide at a cusp but carry different skin weights. The coordinate lookup stores both point indices under one key, overwrites the incoming entry, and assigns both output handles the outgoing handle's weights. The distinct controls should trade sides with their respective weights.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorOrigins.ts
- size: design
- cause: coincident control points share one provenance key
- confidence: sure

## A symmetric handle move reports success when projection holds it in place
- where: packages/geom/src/paths/anchorSymmetry.ts:185 (moveHandlesSymmetric)
- scenario: Two mirrored cubic subpaths meet a mirror axis on an anchor whose outgoing handle is on the axis and fixed by the reflection, or use a single cubic lying entirely on the axis. Drag the fixed handle perpendicularly to the axis. The averaged target is its original point, yet the function replaces the handle and returns true, allowing an unchanged edit to commit.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/anchorSymmetry.ts
- size: function
- cause: success tracks target presence instead of movement
- confidence: sure

## Files read

packages/geom/src/paths/anchorBrush.ts
packages/geom/src/paths/anchorEdits.ts
packages/geom/src/paths/anchorFields.ts
packages/geom/src/paths/anchorOrigins.ts
packages/geom/src/paths/anchorSelection.ts
packages/geom/src/paths/anchorSymmetry.ts
packages/geom/src/paths/anchorValues.ts
packages/geom/src/paths/anchorWrite.ts
packages/geom/src/paths/anchors.ts

<!-- done: 7 findings, files read: 9 -->
