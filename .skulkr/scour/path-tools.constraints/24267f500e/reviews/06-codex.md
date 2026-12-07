## A non-finite curvature comb sample count can hang the canvas
- where: packages/path-tools/src/comb/comb.ts:30 (combCommands)
- scenario: Supply samplesPerSegment: Infinity through the comb extension's options and edit a path containing a curve. The sampler rounds Infinity and loops while its index is below Infinity, so the redraw never completes. Invalid counts should fall back to a finite count.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/curvature.ts
- size: line
- cause: unvalidated sample count
- confidence: sure

## Explicitly undefined comb options override the documented defaults
- where: packages/path-tools/src/comb/comb.ts:27 (combCommands)
- scenario: Build options as { scale: settings.combScale } with combScale unset. Object spread replaces 2000 with undefined, so the sampler computes NaN tip coordinates for every tooth on a curve. The absent setting should use the same scale as an omitted property. An undefined color likewise replaces the default stroke color.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: spread overwrites defaults with undefined
- confidence: sure

## Path effect edit params advertise a source visibility change the action ignores
- where: packages/path-tools/src/actionParamSchema.ts:33 (EditPathEffectParams)
- scenario: Set hideSources: false when invoking editPathEffect on a text-along-path effect. The type accepts it through PathEffectOptions, but the action only uses withEffectSettings, which ignores hideSources. The edit params should expose only settings the edit action supports.
- evidence: read
- severity: low
- fix:
- size: line
- cause: creation settings reused as edit settings
- confidence: sure

## Bridge tension has no effect on an edited Spiro path
- where: packages/path-tools/src/bridge/bridge.ts:80 (bridgeAnchorsAction)
- scenario: In path edit select the two ends of an open Spiro contour and invoke Bridge at tension 0, then undo and repeat at 1. The join adds cubic handles to the control path, but Spiro storage solves again from the control anchor positions and kinds and discards those handles. The action should either produce the requested bridge or be unavailable for this representation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bridge writes handles into an anchor-only representation
- confidence: sure

## Adding a constraint can break an existing link between shapes
- where: packages/path-tools/src/constraints/anchorConstraints.ts:154 (constraintCommand)
- scenario: Link one endpoint of a diagonal open segment to an anchor on another unconstrained shape, then select both ends and apply Horizontal. The local solve can move the linked endpoint, and setConstraints writes just that shape through store, bypassing the linked edit solve. The other endpoint of the link stays put and the link breaks even though it could have followed.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintsExtension.ts, packages/path-tools/src/constraints/constraintLinks.ts
- size: design
- cause: constraint command bypasses the linked solve
- confidence: sure

## Selecting the same anchors in reverse lets users add the same constraint again
- where: packages/path-tools/src/constraints/anchorConstraints.ts:109 (sameConstraint)
- scenario: Apply Horizontal after selecting A then B, then select B followed by A and apply Horizontal again. The solver treats both pairs as the same alignment, but ordered equality allows the duplicate and the action creates another history entry. Deleting one glyph still leaves the alignment enforced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: structural equality on symmetric relations
- confidence: sure

## Visible dimension ticks can fall outside their own click target
- where: packages/path-tools/src/constraints/constraintGlyphs.ts:209 (constraintMarkAt)
- scenario: On a long segment, click the tip of a length mark's end tick. The glyph draws it 8 pixels along the dimension bar and 3 pixels off its axis, about 8.54 pixels from the center, outside the extension's 8-pixel hit radius. Clicking the visible stroke should select the mark.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hit testing uses center distance for an elongated glyph
- confidence: sure

## Coincident glyph positions make earlier constraints individually unselectable
- where: packages/path-tools/src/constraints/constraintGlyphs.ts:210 (constraintMarkAt)
- scenario: Put both a Horizontal and a Length constraint on one long segment. Both glyphs have the same center and the same hit disk, so every click within that disk selects the later constraint, including clicks on the earlier glyph's distinct strokes. Each constraint should have a selectable mark while both exist.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared mark centers and last-wins hit ties
- confidence: sure

## An anisotropic view changes where a broken on-path link says it should attach
- where: packages/path-tools/src/constraints/constraintLinkMarks.ts:57 (constraintLinkMarks)
- scenario: Use a segment from (0,0) to (10,10) and a linked anchor stranded at (0,10). The world-space nearest point is (5,5), but with a 2x horizontal scale and 1x vertical scale the dash ends at screen (4,2), the projection of world (2,2), instead of screen (10,5). The dash should project the target found by the world-space constraint.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nearest point computed after changing the distance metric
- confidence: sure

## A stale anchor selection can throw while evaluating the Length command
- where: packages/path-tools/src/constraints/anchorConstraints.ts:99 (constraintsForAnchors)
- scenario: Resample a three-anchor path, select two of the new anchors with indices above 2, then undo the resample while the path stays open. Querying the Length variant's enabled state measures a pair by dereferencing the now-missing points and throws. Constraints should only be made from anchors still in the path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked anchor indices after path history changes
- confidence: sure

## Constraint creation uses Spiro control indices to solve a different polygon
- where: packages/path-tools/src/constraints/anchorConstraints.ts:116 (withAdded)
- scenario: Edit a Spiro contour whose first interval is represented by multiple cubic pieces, then add Horizontal to its first two control anchors. The action builds [0, 1] in the control path's numbering, but setConstraints solves against the drawn polygon, where index 1 is an intermediate anchor. The solver moves the wrong pair and then the store reads that solved outline as control points. The constraint should act on the selected controls, or be unavailable for the representation.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintsExtension.ts, packages/path-tools/src/constraints/pathConstraints.ts
- size: design
- cause: mismatched control-path and outline anchor numbering
- confidence: sure

## Every-Nth selection treats an expired selection as a live starting point
- where: packages/path-tools/src/anchorSelect/anchorSelect.ts:96 (selectEveryNthAnchorAction)
- scenario: Resample a three-anchor path, select only a new anchor above index 2, and undo. Alt+N passes the stale nonempty selection through, so everyNthAnchor skips every subpath and returns no anchors. With no surviving selected anchor it should start at each subpath's first anchor and select 0 and 2 at the default step.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/anchorSelection.ts
- size: line
- cause: branch on selection size before validating indices
- confidence: sure

## Files read

packages/path-tools/src/actionParamSchema.ts
packages/path-tools/src/anchorSelect/anchorSelect.ts
packages/path-tools/src/bridge/bridge.ts
packages/path-tools/src/comb/comb.ts
packages/path-tools/src/constraints/anchorConstraints.ts
packages/path-tools/src/constraints/constraintGlyphs.ts
packages/path-tools/src/constraints/constraintLinkMarks.ts

<!-- done: 12 findings, files read: 7 -->
