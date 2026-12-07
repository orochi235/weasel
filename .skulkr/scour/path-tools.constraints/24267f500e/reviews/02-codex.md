## The path-edit comb accepts sample counts that can freeze the canvas
- where: packages/path-tools/src/comb/comb.ts:30 (combCommands)
- scenario: Enable the comb on a path with a curved segment and supply `samplesPerSegment: Infinity` through the extension's options callback, for example from a division by a zero sampling interval. The render enters an unbounded tooth-generation loop and cannot finish. An invalid sample count should fall back to a finite default, and large finite counts should be bounded.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/curvature.ts
- size: function
- cause: sample count forwarded to an unbounded loop
- confidence: sure

## An omitted comb scale can become a non-finite tooth position
- where: packages/path-tools/src/comb/comb.ts:27 (combCommands)
- scenario: Pass `{ scale: settings.scale }` while the optional setting is undefined. The spread replaces the default 2000 with undefined, which is multiplied by curvature in `toothAt`. The comb builds paths from NaN tip coordinates instead of using the default tooth length.
- evidence: read
- severity: low
- fix:
- size: line
- cause: spread defaults overwritten by undefined
- confidence: sure

## Adding a local constraint can break an existing link to another node
- where: packages/path-tools/src/constraints/anchorConstraints.ts:154 (constraintCommand)
- scenario: Link an endpoint of a sloped path to a free endpoint of another path with a coincident link. Select both endpoints of the sloped path and apply Horizontal. The local solve moves the linked endpoint, but `setConstraints` stores only that node's path and constraint data. The other endpoint stays behind and the link breaks even though it could follow as it does during a normal path edit.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintsExtension.ts, packages/path-tools/src/constraints/constraintLinks.ts
- size: design
- cause: constraint creation bypasses the linked solve
- confidence: sure

## Reversing anchor selection allows the same constraint to be added twice
- where: packages/path-tools/src/constraints/anchorConstraints.ts:109 (sameConstraint)
- scenario: Apply Horizontal to anchors 0 then 1. Clear and select 1 then 0. Horizontal is enabled again and stores a second constraint with the same geometric meaning because the ordered pairs differ. Deleting one copy leaves the path constrained.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: structural equality for an unordered anchor pair
- confidence: sure

## A stale anchor selection makes the Length command throw
- where: packages/path-tools/src/constraints/anchorConstraints.ts:99 (constraintsForAnchors)
- scenario: Select anchors 0 and 3 on a four-anchor path, then let the host replace that node's geometry with a three-anchor path while the editor stays open. The dep preserves the selection for the same node id. Querying whether the default Length variant is enabled reads `points[3].x` and throws. The command should reject the stale anchor index.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selected indices used without checking current anchor bounds
- confidence: sure

## Constraints sharing a segment can hide each other from hit testing
- where: packages/path-tools/src/constraints/constraintGlyphs.ts:210 (constraintMarkAt)
- scenario: Apply Horizontal and then Length to the same two anchors. Both marks use the same offset midpoint, so every click in the H's hit area ties and returns Length, including clicks on the vertical strokes of the H. The earlier constraint cannot be selected independently for deletion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared glyph centers and last-wins hit ties
- confidence: sure

## A visible part of the length mark is outside its hit target
- where: packages/path-tools/src/constraints/constraintGlyphs.ts:208 (constraintMarkAt)
- scenario: Click the outer tip of a length mark's end cap using the extension's eight-pixel hit radius. The tip is eight pixels along the bar and three pixels across it from the center, so the click misses at about 8.54 pixels despite landing on the stroke. The visible end cap should be clickable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: center-only hit test for an elongated glyph
- confidence: sure

## A stretched view redirects the broken-link guide away from its world-space target
- where: packages/path-tools/src/constraints/constraintLinkMarks.ts:57 (constraintLinkMarks)
- scenario: An anchor at (0, 10) is linked to the straight segment from (0, 0) to (10, 10). The constraint's world-space nearest point is (5, 5). At scale (2, 1), the mark projects onto the already-scaled segment and ends at screen point (4, 2), while the constraint target projects to (10, 5). Changing the view scale alone moves the guide's endpoint along the path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nearest point computed after nonuniform projection
- confidence: sure

## Typed bindings and triggers reject the options that Average and Nudge Anchors read
- where: packages/path-tools/src/actionParamSchema.ts:41 (ActionParamSchema)
- scenario: A TypeScript consumer calls `actions.trigger('averageAnchors', { axis: 'x' })` to line up selected anchors, or binds `nudgeAnchors.left` with `{ magnitude: 'big' }`. Both actions implement those options, but the missing schema entries make routing treat those ids as taking no params. A typed call should accept the supported options without going through a dynamic action id.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing schema entries for parameterized anchor commands
- confidence: sure

## Bridge Anchors stays enabled when the active path extension vetoes the bridge
- where: packages/path-tools/src/bridge/bridge.ts:88 (bridgeAnchorsAction.enabled)
- scenario: Open a path with a path-edit extension whose `finishEdit` refuses closure, and select the two endpoints of one open subpath. The gate tries a bare join and enables Bridge. Running it builds a closed path, which `commitAnchorEdit` sends through the extension, so the command commits nothing. The gate should check the bridge that the invoker can actually finish.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathEdit/anchorEditing.ts
- size: function
- cause: availability checks geometry without extension finalization
- confidence: sure

## Delete Constraint stays enabled after undo removes the selected mark
- where: packages/path-tools/src/constraints/anchorConstraints.ts:187 (deleteConstraintAction.enabled)
- scenario: Add a constraint, click its mark, and undo its addition while the same node remains in path edit. Path-edit state still holds the mark index, so Delete Constraint reports enabled. The extension sees that the index is past the end of the list and deletes nothing. The command should be unavailable once its target is gone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selection owner checked without checking the live constraint list
- confidence: sure

## Anchor selection shortcuts stay enabled after the editable path becomes unavailable
- where: packages/path-tools/src/anchorSelect/anchorSelect.ts:38 (createAnchorSelectAction)
- scenario: Keep a node selected and in path edit while a host update replaces its polygon with geometry the edit dep cannot decode. Invert Anchor Selection still reports enabled based on the editing id. Invoking it finds no polygon and does nothing, so the action can claim the shortcut without a target to select.
- evidence: read
- severity: low
- fix:
- size: function
- cause: enabled gate checks the edit id without checking editable geometry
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
