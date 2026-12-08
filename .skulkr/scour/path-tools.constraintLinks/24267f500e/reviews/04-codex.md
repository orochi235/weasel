## Link targeting chooses a farther anchor on the topmost path
- where: packages/path-tools/src/constraints/linkAnchor.ts:111 (linkTargetAt)
- scenario: Drop at (0, 0) with a 6 px reach, with an anchor at (0, 0) on a lower path and an anchor at (5, 0) on a higher path. The higher path wins and the dragged anchor jumps 5 px even though the documented nearest target is directly under it.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: first qualifying node wins without cross-node distance comparison
- confidence: sure

## Linking a child in a transformed container uses its parent-local preview as world geometry
- where: packages/path-tools/src/constraints/linkAnchor.ts:203 (linkAnchorAction)
- scenario: Put a rect-pose path in a container translated 100 px and Alt-drag one of its anchors onto another path. The drag preview supplies the stored pose with the parent transform removed, but the drop code compares it directly to world-space targets. A visible target can be missed, or a path around 100 px away can be selected and produce a misplaced commit.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: parent-local preview decoded without its frame
- confidence: sure

## A successful link drag can insert a constraint that is already broken
- where: packages/path-tools/src/constraints/linkAnchor.ts:146 (linkOps)
- scenario: Alt-drag a fixed anchor with another path's anchor 4 px from its fixed position. The preview keeps the fixed anchor in place and the nearby target qualifies. editOps puts the anchor back at its fixed position after the attempted snap, yet linkOps inserts the coincidence without testing the solved positions. The promised fallback to a plain move never runs.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: new link built from the requested path before constraint finishing
- confidence: sure

## Setting a local constraint can break an existing link
- where: packages/path-tools/src/constraints/constraintsExtension.ts:41 (setConstraints)
- scenario: Link one endpoint of a segment to an anchor on another node, then apply a new length to that segment in path edit. The isolated least-movement solve moves both endpoints and the raw store commits only this node. The existing coincidence is now broken even though moving only the free endpoint could have satisfied both constraints.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/pathConstraints.ts, packages/path-tools/src/constraints/constraintLinks.ts, packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: constraint-list edits bypass linked edit finishing
- confidence: sure

## Moving the anchor side of an on-path link leaves the target behind
- where: packages/path-tools/src/constraints/constraintLinks.ts:209 (finishLinkedTransform)
- scenario: A node has an anchor at (40, 0) linked to another node's horizontal segment from (0, 0) to (100, 0). Move the anchor's node 30 px down. The solver projects the moved anchor back onto the original segment and declares success without moving the target. The caller discards the solver's correction to the moved node, so the committed anchor ends up 30 px off the target despite a solution in which the target follows.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts, packages/geom/src/constraints/solve.ts
- size: design
- cause: solver can move transformed anchors whose corrections are discarded
- confidence: sure

## Local constraints on Spiro paths are solved against the wrong anchors
- where: packages/path-tools/src/constraints/pathConstraints.ts:97 (solveNodeConstraints)
- scenario: With the combined path-tools preset, select two consecutive Spiro control points separated in the rendered path by extra cubic joins and make them horizontal. The action numbers the control points, while the solver interprets those numbers as raw cubic anchors and passes the raw path to the representation's store method as if it were the control path. The intended pair can remain unsatisfied, and the curve can change at unrelated points. constrainNodeEdit and constraintConflictsOf likewise read the raw path, while the extension draws marks on the control path.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintsExtension.ts
- size: design
- cause: constraint helpers mix rendered and representation edit paths
- confidence: sure

## Link diagnostics read rendered anchors for links created on representation anchors
- where: packages/path-tools/src/constraints/constraintLinks.ts:229 (brokenConstraintLink)
- scenario: Alt-drag an ordinary path's anchor onto a Spiro control point whose control index differs from its rendered anchor index because of intervening cubic joins. The link gesture and subsequent linked solves use the control-path index, but conflict reporting reads that number as an index into the raw rendered path and can flag a link whose actual anchors coincide.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: conflict reporting bypasses path representations
- confidence: sure

## A locked annotation layer can swallow a valid Alt-drag
- where: packages/path-tools/src/constraints/linkAnchor.ts:149 (linkOps)
- scenario: Lock the first annotation layer and Alt-drag between two editable paths on an unlocked layer. The action targets the locked layer for insertion, cancels the underlying move, and submits a batch the scene refuses. The ordinary move promised when a link cannot be made is lost.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: link layer selected without checking insertion eligibility
- confidence: sure

## Segment targeting leaves a gap just outside an endpoint's anchor reach
- where: packages/path-tools/src/constraints/linkAnchor.ts:80 (landingOn)
- scenario: At 1× zoom with a 6 px reach, drop at (5, 5) beside the segment from (0, 0) to (100, 0). The endpoint is about 7.1 px away, so no anchor qualifies. The closest segment point at (5, 0) is 5 px away, but segmentAt rejects it because that projected point is near the endpoint. The drop stays unlinked despite being within segment reach.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: segment hit testing applies a second endpoint exclusion
- confidence: sure

## Drape consumes horizontal scrolling without changing the radius
- where: packages/path-tools/src/drape/drape.ts:49 (drapeDrag)
- scenario: During a Drape drag on a canvas with wheel panning, use a trackpad to scroll horizontally with deltaX nonzero and deltaY zero. The radius stays the same, yet Drape calls onRadius and claims the wheel event. The dispatcher therefore never delivers the horizontal scroll to the canvas pan binding.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: wheel handler claims events with no vertical travel
- confidence: sure

## Add extremes can be enabled for an edit its own commit path refuses
- where: packages/path-tools/src/extremes/addExtremes.ts:95 (addExtremeAnchorsAction.enabled)
- scenario: On a curved path with an interior extreme, mount a path-edit extension whose finishEdit refuses edits that insert anchors. The enabled predicate reports that Add extremes can run because the scratch split succeeds. Invoking the command does nothing because commitAnchorEdit checks that same split with the finishing extensions.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: scratch eligibility omits the commit's finishing check
- confidence: sure

## Successful link drops restore the anchor selection from before the drag
- where: packages/path-tools/src/constraints/linkAnchor.ts:214 (linkAnchorAction)
- scenario: Start with anchor A selected, Alt-drag unselected anchor B to a valid target, and release. The delegated drag selects B at press, but the successful link calls the cancel path, which restores A. The link still commits, so the next anchor command affects A even though the same drag dropped in empty space leaves B selected.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts
- size: function
- cause: successful link uses cancel to finalize delegated drag
- confidence: sure

## Link drops compare coordinates from different parallax planes
- where: packages/path-tools/src/constraints/linkAnchor.ts:194 (linkAnchorAction)
- scenario: Pan the camera until a parallax layer is offset from the main layer, then Alt-drag a main-layer anchor directly onto a visible parallax anchor. Target detection compares the main-layer drop to the parallax path's stored plane coordinates and can miss a target directly under the drop or select one visibly far away.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: hit testing omits conversion to a common plane
- confidence: sure

## One linked node that loses its editable path disables the rest of the network
- where: packages/path-tools/src/constraints/constraintLinks.ts:152 (finishLinkedEdit)
- scenario: A is linked to B and C, with both links initially valid. Replace C's polygon with a non-path node shape while keeping its scene id. Editing A now returns undefined from the linked finisher because C has no path. The extension falls back to a local solve, silently ignoring the still-valid A–B link as well.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: a missing linked path triggers a whole-network fallback
- confidence: sure

## Files read

packages/path-tools/src/constraints/constraintLinks.ts
packages/path-tools/src/constraints/constraintsExtension.ts
packages/path-tools/src/constraints/linkAnchor.ts
packages/path-tools/src/constraints/pathConstraints.ts
packages/path-tools/src/drape/drape.ts
packages/path-tools/src/extremes/addExtremes.ts

<!-- done: 14 findings, files read: 6 -->
