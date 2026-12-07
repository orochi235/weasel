## Explicitly undefined comb options erase drawing defaults
- where: packages/path-tools/src/comb/comb.ts:27 (combCommands)
- scenario: A caller forwards `{ scale: settings.combScale, color: settings.combColor }` with both settings unset → the spread overwrites the advertised defaults with undefined. A curved segment produces NaN tip coordinates and the commands have an undefined paint color, where the same unset options should draw the default comb.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: defaults overwritten by undefined properties
- confidence: sure

## Infinite comb density blocks the rendering thread
- where: packages/path-tools/src/comb/comb.ts:30 (combCommands)
- scenario: A visible comb on a curved path receives `samplesPerSegment: Infinity`, for example from an unbounded numeric setting → the value reaches geom's sample loop, which keeps allocating teeth instead of returning drawing commands. The renderer should use a finite count.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/curvature.ts
- size: function
- cause: unvalidated sample count
- confidence: sure

## Reversing the anchor selection order adds the same constraint again
- where: packages/path-tools/src/constraints/anchorConstraints.ts:117 (withAdded)
- scenario: Select anchors A then B and apply Horizontal. Clear the selection, select B then A, and apply Horizontal again → raw equality treats the reversed pair as new, so the action is enabled and adds a second constraint and history entry for the same geometric condition. The duplicate should be a no-op just like applying Horizontal twice in the original order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: structural equality for symmetric constraints
- confidence: sure

## A length constraint can throw when the selection contains an obsolete anchor index
- where: packages/path-tools/src/constraints/anchorConstraints.ts:99 (constraintsForAnchors)
- scenario: A canvas host supplies selected indices 0 and 4, then replaces the open path with a three-anchor polygon while preserving its id and selection. Evaluating whether Length is enabled with no explicit length reads `points[4].x` and throws. The unavailable pair should make the command inapplicable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selected indices used without validating against the current path
- confidence: sure

## Stacked constraint marks make the earlier constraint impossible to select
- where: packages/path-tools/src/constraints/constraintGlyphs.ts:210 (constraintMarkAt)
- scenario: Constrain an edge Horizontal and then constrain its Length. Both glyph centers are the same offset point for that edge, so every click within reach ties and always selects Length. The user should be able to click the Horizontal mark to delete that constraint while retaining Length.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: coincident hit centers with a fixed tie winner
- confidence: sure

## The ends of a drawn constraint glyph can fall outside its click target
- where: packages/path-tools/src/constraints/constraintGlyphs.ts:209 (constraintMarkAt)
- scenario: Click the outer end of a fixed pin's cap stroke. Its position is 6 px along the pin and 7 px sideways from the hit center, over 9 px away, so the 8 px click test misses a visible part of the glyph. The ends of a length glyph's ticks likewise sit over 8 px from its center.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hit test measures distance to center instead of drawn strokes
- confidence: sure

## Constraint marks can land in the empty space of a concave shape
- where: packages/path-tools/src/constraints/constraintGlyphs.ts:51 (frameOf)
- scenario: Constrain the notched edge from (70,30) to (30,30) in a U-shaped polygon with vertices (0,0), (100,0), (100,100), (70,100), (70,30), (30,30), (30,100), (0,100). The average of the anchors is (50,57.5), inside the notch, so the horizontal mark sits at (50,42) over empty canvas. The documented inside placement for that edge is toward the solid part of the polygon.
- evidence: read
- severity: low
- fix:
- size: design
- cause: global vertex average used as an interior-side test
- confidence: sure

## A stretched view changes where a broken on-path link appears to want its anchor
- where: packages/path-tools/src/constraints/constraintLinkMarks.ts:57 (constraintLinkMarks)
- scenario: A broken link holds an anchor at (10,0) on the segment from (0,0) to (10,10). The solver's nearest world point is (5,5). With view scales x=2 and y=1, the dashed line ends at screen (16,8), the projection of (8,8), instead of screen (10,5). The line should show the same target as the constraint under either view scale.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nearest-point calculation uses screen distance instead of world distance
- confidence: sure

## Delete constraint stays enabled after the selected constraint disappears
- where: packages/path-tools/src/constraints/anchorConstraints.ts:185 (deleteConstraintAction.enabled)
- scenario: Select a constraint mark at index 1, then have the host remove that constraint from the same open node through a scene update. The path-edit mark still stores index 1, so Delete constraint reports enabled even though the extension's delete handler rejects the out-of-range index. The command should disable when the selected mark has no constraint to delete.
- evidence: read
- severity: low
- fix: packages/path-tools/src/constraints/constraintsExtension.ts
- size: function
- cause: mark ownership checked without validating the constraint index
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
