## Segment hit testing discards valid hits behind a nearer endpoint
- where: packages/geom/src/paths/anchorEdits.ts:219 (segmentAt)
- scenario: With a 5 px tolerance, query (0,0) against a subpath starting at (0,1) and heading away vertically, and a second subpath running horizontally from (-20,3) to (20,3). The first hit is rejected as an endpoint and the function returns null, even though the second segment is within tolerance and far from its endpoints.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchors.ts
- size: function
- cause: endpoint exclusion happens after selecting the global winner
- confidence: sure

## Cutting at the seam of a curved loop loses its closing endpoint data
- where: packages/geom/src/paths/anchorOrigins.ts:261 (writeTrackedAnchors)
- scenario: Give the initial M and the explicit closing C endpoint different vertex colors, then cut the loop at its first anchor using openSubpathAt. The two resulting open ends come from distinct commands in the old path, but both receive the old M color. The same loss applies to per-point weights.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorEdits.ts
- size: design
- cause: closing provenance is only used when the same flat anchor is written twice
- confidence: sure

## A typed handle value can be overridden on a selected symmetry partner
- where: packages/geom/src/paths/anchorFields.ts:99 (writeAnchorField)
- scenario: Select corresponding handles on a reflected pair whose x positions are -5 and 5, and type an absolute x of 5. The handle already at 5 is omitted from the explicit targets, so the first handle's image moves it to -5 even though both selected handles should receive 5.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorSymmetry.ts
- size: function
- cause: unchanged explicit targets are discarded before assigning images
- confidence: sure

## Inserting at a self-intersection copies data from an unrelated anchor
- where: packages/geom/src/paths/anchorOrigins.ts:235 (editAnchorSetTracked)
- scenario: On the open path M0 0 L10 0 L10 10 L5 0, insert halfway along the first segment. The new (5,0) anchor takes the last anchor's color, width and point weights, with no made flag, instead of blending the data from (0,0) and (10,0). The last anchor itself remains in the path.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorEdits.ts
- size: design
- cause: coordinate equality treats a known insertion as a copy
- confidence: sure

## Conflicting images of selected handles depend on selection order
- where: packages/geom/src/paths/anchorSymmetry.ts:163 (moveHandlesSymmetric)
- scenario: On a four-anchor rotationally symmetric cubic loop, select the out handles at 0 and 180 degrees and offset both by (1,0). Their rotations send opposite deltas to the unselected out handle at 90 degrees. Reversing the selection order reverses the unselected handle's displacement, contrary to the function's order-independence contract.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first image wins on an unselected handle
- confidence: sure

## A projected handle move reports a change when the handle stays put
- where: packages/geom/src/paths/anchorSymmetry.ts:191 (moveHandlesSymmetric)
- scenario: Take an open cubic lying on the horizontal mirror axis, with its first out handle at (3,0). Use writeAnchorField to set its outY to 2 under that mirror. Averaging projects the target back to (3,0), but the helper replaces the handle and returns true, so the field write reports movement and a tracked edit proceeds to re-encode.
- evidence: read
- severity: low
- fix:
- size: function
- cause: return value checks whether targets exist instead of whether their coordinates changed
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

<!-- done: 6 findings, files read: 9 -->
