## Editing a path effect silently ignores the advertised hideSources setting
- where: packages/path-tools/src/actionParamSchema.ts:33 (EditPathEffectParams)
- scenario: Invoke editPathEffect with a selected text-along-path effect and { hideSources: false }. The call type-checks because PathEffectParams includes every field except kind, and the action describes the remaining params as settings. The settings reader ignores hideSources for edits, so the command silently leaves the sources hidden. The edit schema should expose the settings the edit can apply.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathEffects/actions.ts
- size: line
- cause: creation settings reused in the edit schema
- confidence: sure

## An undefined comb scale overrides the documented default
- where: packages/path-tools/src/comb/comb.ts:27 (combCommands)
- scenario: A canvas forwards { scale: preferences.combScale } while that optional preference is unset. The spread replaces 2000 with undefined. On a curved segment, toothAt multiplies the curvature by undefined, sending NaN tip positions into the draw paths. Leaving the preference unset should produce the default comb.
- evidence: read
- severity: low
- fix:
- size: line
- cause: spread overwrites optional defaults with undefined
- confidence: sure

## A non-finite comb sample count can freeze rendering
- where: packages/path-tools/src/comb/comb.ts:30 (combCommands)
- scenario: A host forwards samplesPerSegment: Infinity from a numeric setting into a visible comb on a cubic path. Geom rounds the value and applies only a minimum, then runs a loop to create infinitely many teeth on the first curve, blocking the draw and accumulating memory until failure. Non-finite counts should fall back to a finite count.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/curvature.ts
- size: function
- cause: unbounded sample count
- confidence: sure

## A reversed anchor selection can add the same constraint twice
- where: packages/path-tools/src/constraints/anchorConstraints.ts:109 (sameConstraint)
- scenario: Apply Horizontal to anchors 0 then 1. Clear the selection, select 1 then 0, and apply Horizontal again. The solver imposes the same equality, but the action sees [1, 0] and [0, 1] as different and adds another history entry and overlapping constraint. Deleting either copy leaves the edge constrained. The second application should be disabled as a no-op.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ordered equality for symmetric constraints
- confidence: sure

## Measuring a length constraint throws on stale selected anchor indices
- where: packages/path-tools/src/constraints/anchorConstraints.ts:99 (constraintsForAnchors)
- scenario: A controlled path-edit host replaces a four-anchor polygon with a triangle under the same ID while retaining its selection of anchors 0 and 3. Opening a menu that checks the Length variant calls withAdded with no explicit length. The distance calculation dereferences points[3] and throws. The action should reject pairs that no longer exist before trying to measure or store them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selected indices used without validating against the current path
- confidence: sure

## Applying a local constraint can break a link that could have followed the edit
- where: packages/path-tools/src/constraints/anchorConstraints.ts:154 (constraintCommand)
- scenario: Link an anchor of path B to an endpoint of a slanted edge on path A using Coincident. In path edit on A, apply Horizontal to the slanted edge. The local solve can move the linked endpoint, but setConstraints stores only A through dep.store, bypassing the linked path-edit finish. B stays put and the link breaks, even though the same endpoint movement from a regular path edit could carry B with it.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintsExtension.ts, packages/path-tools/src/constraints/constraintLinks.ts, packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: constraint changes bypass linked edit completion
- confidence: sure

## Constraints on Spiro points can target different anchors in the solved path
- where: packages/path-tools/src/constraints/anchorConstraints.ts:116 (withAdded)
- scenario: Edit a Spiro contour whose first span takes more than one cubic piece and apply Fixed to its second displayed control point. The action stores anchor index 1 from the control polygon, while solveNodeConstraints interprets that index in the solved polygon, where it belongs to an intermediate anchor. The selected control point maps to a later index. The command should map the point through the representation or decline the unsupported constraint.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintsExtension.ts
- size: design
- cause: control-path indices passed to a solved-path constraint solver
- confidence: sure

## Constraints with the same mark center cannot be selected individually
- where: packages/path-tools/src/constraints/constraintGlyphs.ts:210 (constraintMarkAt)
- scenario: On a wide rectangle, apply Horizontal to its top edge, then add a Length constraint at the edge's current length. Both marks have the same hit center. Every click within reach returns the later Length constraint, including clicks on the visible H, so the user cannot select Horizontal to delete it while keeping Length.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: coincident hit centers with a fixed tie winner
- confidence: sure

## The tips of dimension marks can miss their own hit area
- where: packages/path-tools/src/constraints/constraintGlyphs.ts:208 (constraintMarkAt)
- scenario: Draw a Length glyph on a long horizontal edge. Its visibly stroked end ticks reach 8 px along the mark and 3 px across it, so their tips are about 8.54 px from the hit center. With the extension's 8 px reach, a click on one of those tips misses a mark that is visibly under the pointer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: center-radius hit testing excludes drawn strokes
- confidence: sure

## Broken On Path links point to a different target at unequal zoom scales
- where: packages/path-tools/src/constraints/constraintLinkMarks.ts:57 (constraintLinkMarks)
- scenario: An anchor at world (50, 0) is linked to a straight diagonal from (0, 0) to (100, 100). The solver's nearest point is (25, 25). With x zoom 2 and y zoom 1, that projects to (50, 25), but the dashed mark ends at (80, 40) because wanted recomputes the nearest point in stretched screen coordinates. The diagnostic line should project the point the world-space constraint uses.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nearest-point search uses the display metric
- confidence: sure

## Anchor selection commands report enabled when there is no editable polygon
- where: packages/path-tools/src/anchorSelect/anchorSelect.ts:38 (createAnchorSelectAction)
- scenario: A controlled path-edit host keeps editingId on a selected child while its parent is scaled to a singular frame. Core returns null from getEditablePath because it cannot store edits in that frame. The selection actions still report enabled from the ID and selection alone, then return without action when editedSet fails. The bar and keyboard routing should get the same applicability answer as the invoker.
- evidence: read
- severity: low
- fix:
- size: function
- cause: enablement omits the invoker's editable-path check
- confidence: sure

## Bridge Anchors can report enabled when an edit extension refuses the join
- where: packages/path-tools/src/bridge/bridge.ts:88 (bridgeAnchorsAction.enabled)
- scenario: Install a path-edit extension whose finishEdit rejects topology changes that join separate contours. Select endpoints on two open contours and invoke Bridge Anchors. Its enabled check succeeds on a scratch straight join, but the actual curved join goes through commitAnchorEdit and the extension refuses it. The command still appears available and its shortcut can be consumed while no edit is made.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathEdit/anchorEditing.ts
- size: function
- cause: availability probes a different edit and skips extension validation
- confidence: sure

## The inward offset can put a constraint mark outside a thin shape
- where: packages/path-tools/src/constraints/constraintGlyphs.ts:53 (frameOf)
- scenario: On a non-modal canvas with the standard Select tool active, edit a filled 100×6 px rectangular polygon with no stroke and apply Horizontal to the top edge. The H is centered 12 px down, so it lies wholly past the bottom of the rectangle. Clicking it is an empty-canvas click, which the active tool's clearSelection binding handles before the ambient selectAnchor binding can pick the mark. An inward offset that fits the shape would keep this mark selectable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed offset picks an inward direction without checking the available interior
- confidence: sure

## Files read

packages/path-tools/src/actionParamSchema.ts
packages/path-tools/src/anchorSelect/anchorSelect.ts
packages/path-tools/src/bridge/bridge.ts
packages/path-tools/src/comb/comb.ts
packages/path-tools/src/constraints/anchorConstraints.ts
packages/path-tools/src/constraints/constraintGlyphs.ts
packages/path-tools/src/constraints/constraintLinkMarks.ts

<!-- done: 13 findings, files read: 7 -->
