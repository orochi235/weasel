## An infinite curvature-comb sample count freezes drawing
- where: packages/path-tools/src/comb/comb.ts:30 (combCommands)
- scenario: A host enables the comb on a cubic path and computes samplesPerSegment as a target density divided by a slider value of zero. The resulting Infinity reaches geom's sample loop, which keeps appending teeth without returning. The overlay should fall back to a finite sample budget.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/curvature.ts
- size: function
- cause: unbounded sample count
- confidence: sure

## Explicitly undefined comb options erase documented defaults
- where: packages/path-tools/src/comb/comb.ts:27 (combCommands)
- scenario: A host forwards an unset preference as { scale: undefined } on a curved path. Spreading it over the defaults passes undefined into the tooth-length calculation, yielding non-finite tip coordinates instead of the documented scale of 2000. Forwarding { color: undefined } similarly emits a solid paint with no color.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: spread overwrites defaults with undefined
- confidence: sure

## Bridge retains the wrong sides of asymmetric stroke widths after reversing a two-anchor subpath
- where: packages/path-tools/src/bridge/bridge.ts:81 (bridgeAnchorsAction)
- scenario: In a compound path, select the last anchors of two open two-anchor subpaths whose selected ends coincide, then Bridge Anchors. The second subpath reverses and its coincident end merges into the first subpath. Its surviving anchor has no surviving neighbor from its old subpath, so generic origin tracking does not mark it reversed and the stroke width remapper leaves its left and right widths unswapped. The whole-path Bridge handles this reversal explicitly.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEdit/anchorJoin.ts, packages/path-tools/src/pathCommands/cutJoin.ts
- size: function
- cause: missing reversal metadata for the merged subpath
- confidence: sure

## Path-effect action types accept settings the actions silently discard
- where: packages/path-tools/src/actionParamSchema.ts:27 (PathEffectParams, EditPathEffectParams)
- scenario: A typed caller passes hideSources: false to editPathEffect to reveal the source of a Text Along Path node. The schema accepts it, but the edit intentionally leaves source visibility alone. The same generic mapping also advertises foundHidden on creation actions, although that field is bookkeeping computed by the action. The schema should expose the supported settings for each operation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: params derived from stored effect records
- confidence: sure

## Reversing the anchor selection adds the same constraint again
- where: packages/path-tools/src/constraints/anchorConstraints.ts:117 (withAdded)
- scenario: Make two anchors horizontal, then select the same two anchors in reverse order and apply Horizontal again. Ordered deep equality treats [a,b] and [b,a] as different, so the command stays enabled and stores another horizontal constraint on the same pair. It should recognize the already constrained pair and add nothing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: order-sensitive equality for symmetric constraints
- confidence: sure

## A stale selected anchor crashes the Length command
- where: packages/path-tools/src/constraints/anchorConstraints.ts:99 (constraintsForAnchors)
- scenario: A host replaces a four-anchor path in place with a three-anchor path while edit selection still holds indices 2 and 3. The edit-anchor dep preserves selections by node ID and does not validate indices. Opening the Length command with no explicit length dereferences the absent fourth point during its enabled check. The command should disregard stale indices or decline the edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked anchor index during length measurement
- confidence: sure

## Constraint marks on the same edge cannot be picked independently
- where: packages/path-tools/src/constraints/constraintGlyphs.ts:210 (constraintMarkAt)
- scenario: Add Horizontal and then Length to the top edge of a large rectangle. Both glyphs use the same offset midpoint as their sole hit center, so any click in range picks Length, even on the upright strokes of the H. A user cannot select the visible Horizontal glyph to delete it while Length remains. Coexisting marks need independently pickable positions or targets.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: distinct glyphs share one hit center
- confidence: sure

## A stretched view sends the broken-link guide to the wrong point
- where: packages/path-tools/src/constraints/constraintLinkMarks.ts:57 (constraintLinkMarks)
- scenario: An anchor at world (10,0) is linked to a straight segment from (0,0) to (10,10). Its nearest world-space target is (5,5). With x zoom 2 and y zoom 1, the guide instead computes the nearest screen-space point, (16,8), and points to world (8,8). The guide should project the constraint's world-space target to (10,5).
- evidence: read
- severity: low
- fix:
- size: line
- cause: nearest point computed after nonuniform projection
- confidence: sure

## Anchor selection commands claim availability after the edited path disappears
- where: packages/path-tools/src/anchorSelect/anchorSelect.ts:38 (createAnchorSelectAction)
- scenario: A host removes or replaces the edited node while the edit state still carries its ID. The core dep can return null from getEditablePath for this ID. Invert Anchor Selection still reports enabled and can take Alt+I, while its invoker gets no anchor set and does nothing. The availability check should require the same editable polygon as the command.
- evidence: read
- severity: low
- fix:
- size: function
- cause: enabled checks the edit ID without checking the path
- confidence: sure

## Files read

packages/path-tools/src/actionParamSchema.ts
packages/path-tools/src/anchorSelect/anchorSelect.ts
packages/path-tools/src/bridge/bridge.ts
packages/path-tools/src/comb/comb.ts
packages/path-tools/src/constraints/anchorConstraints.ts
packages/path-tools/src/constraints/constraintGlyphs.ts
packages/path-tools/src/constraints/constraintLinkMarks.ts

<!-- done: 9 findings, files read: 7 -->
