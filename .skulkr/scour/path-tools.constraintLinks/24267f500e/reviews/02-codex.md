## Anchor linking favors the topmost anchor over the nearest anchor
- where: packages/path-tools/src/constraints/linkAnchor.ts:111 (linkTargetAt)
- scenario: Drop within 6 px of two paths, with the top path's anchor 5 px away and the lower path's anchor exactly under the drop. The link selects the anchor 5 px away. The documented nearest-anchor rule should select the exact hit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first qualifying anchor wins across nodes
- confidence: sure

## Link drops miss hittable segments near their endpoints
- where: packages/path-tools/src/constraints/linkAnchor.ts:80 (landingOn)
- scenario: Drop at (5,5) near a segment from (0,0) to (100,0) with 6 px reach at unit scale. Neither anchor is within reach of the drop, and the segment is 5 px away. The drop produces no link because segmentAt excludes projections within 6 px of an endpoint.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorEdits.ts
- size: function
- cause: reuses segment picking with an endpoint exclusion based on the projected point
- confidence: sure

## Link drops use parent-local coordinates for nested paths
- where: packages/path-tools/src/constraints/linkAnchor.ts:203 (linkAnchorAction)
- scenario: Alt-drag an anchor on a rect-backed path inside a group translated 100 px in x and drop it exactly on an unrelated root path's anchor. The drag preview supplies a stored parent-local pose, so the link searches 100 px away from the visible drop and may attach to a different path. Reusing the reconstructed path for editOps also supplies local geometry to a world-space edit.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEdit/editAnchors/preview.ts
- size: function
- cause: reconstructs a world-space drop from a stored pose without composing its parent frame
- confidence: sure

## Changing a path's own constraints can break an existing link
- where: packages/path-tools/src/constraints/constraintsExtension.ts:38 (setConstraints)
- scenario: Link the endpoint of a horizontal 10-unit line to an anchor of another path, then set the line's length constraint to 20. The isolated least-motion solve moves both endpoints and store commits that path directly. The linked partner stays put and the new constraint reports success while the existing link breaks. Deleting a constraint with deleteMark uses the same isolated solve and direct store.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintLinks.ts, packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: the constraint-list update bypasses the linked edit solve
- confidence: sure

## Link creation can insert a link that the same edit already violates
- where: packages/path-tools/src/constraints/linkAnchor.ts:146 (linkOps)
- scenario: Alt-drag a fixed anchor with an unlocked target anchor 4 px from its fixed position. The preview keeps the dragged anchor fixed, so the target is within drop reach. editOps pins the anchor back at its fixed position after linkOps snaps it to the target. linkOps then appends a coincident link that starts out broken. The new relation should participate in the solve or the action should fall back to a plain move.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintLinks.ts, packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: new relation is appended after the constraint solve
- confidence: sure

## A locked annotation layer can swallow an otherwise valid anchor move
- where: packages/path-tools/src/constraints/linkAnchor.ts:132 (linkLayer)
- scenario: Lock the first annotation layer, then Alt-drag between two unlocked paths. The action cancels the plain drag and attempts to insert the link on the locked layer. The scene rejects the batch, so the move is lost even though the action promises a plain move when it cannot make a link. A missing explicit layer produces the same failure.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: link layer is selected without checking that it accepts insertion
- confidence: sure

## Successful link drags restore the pre-press anchor selection
- where: packages/path-tools/src/constraints/linkAnchor.ts:214 (linkAnchorAction)
- scenario: With anchor 0 selected, Alt-drag unselected anchor 1 onto another path. The wrapped drag selects anchor 1 during the drag. On a successful link the wrapper calls its cancel path, restoring anchor 0, while the same drag ending off-target commits normally and keeps anchor 1 selected.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts
- size: function
- cause: uses drag cancellation to suppress its standalone geometry commit
- confidence: sure

## Linked transforms try to write followers that were locked after linking
- where: packages/path-tools/src/constraints/constraintLinks.ts:211 (finishLinkedTransform)
- scenario: Link an anchor to a second node's segment, lock the linked follower, then move the segment perpendicular to itself. The extension includes a follower pose write in the batch, which the scene's lock guard refuses. The same unchecked writes can come from finishLinkedEdit. A solve should treat locked followers as immovable or report the resulting conflict.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/pathEditCommits.ts, packages/core/src/domains/paths/pathEditExtension.ts
- size: design
- cause: link propagation has no lock information
- confidence: sure

## Constraint commands solve against the wrong anchors on represented paths
- where: packages/path-tools/src/constraints/pathConstraints.ts:96 (solveNodeConstraints)
- scenario: With both Spiro and constraints enabled, select two Spiro control points where an intermediate generated curve anchor lies between them and add a length constraint. The command numbers the displayed control points. The solve uses the rendered polygon's numbering, so it constrains a generated anchor instead, and passes the rendered polygon to store as though it were the edited control polygon. The same coordinate source is used for conflict checks and ordinary unlinked edits.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintsExtension.ts
- size: function
- cause: resolves the rendered polygon instead of the active path-edit representation
- confidence: sure

## Link conflict reporting reads a different anchor numbering from the link solver
- where: packages/path-tools/src/constraints/constraintLinks.ts:229 (brokenConstraintLink)
- scenario: Link a regular path to the second displayed control point of a Spiro path whose first and second control points have an intermediate generated curve anchor between them. The link targets control anchor 1, and the linked edit solver uses the control polygon. The conflict query uses rendered anchor 1, so it reports the intact link as broken.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintLinkMarks.ts
- size: design
- cause: ignores the path-edit representation when resolving linked paths
- confidence: sure

## Add Extremes reports itself enabled when a path-edit extension refuses the split
- where: packages/path-tools/src/extremes/addExtremes.ts:95 (addExtremeAnchorsAction.enabled)
- scenario: A host installs a finishEdit extension that refuses edits changing the anchor count for a path. On a cubic with an interior extremum, the action appears enabled because its scratch decode can split the curve. Invoking it does nothing because commitAnchorEdit runs finishEdit and gets a refusal.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathEdit/anchorEditing.ts
- size: function
- cause: enablement checks the raw geometry edit without the commit's finishing step
- confidence: sure

## Link target picking compares coordinates across different parallax planes
- where: packages/path-tools/src/constraints/linkAnchor.ts:194 (linkAnchorAction)
- scenario: Offset a parallax layer with camera pan, then Alt-drag a path on that layer onto the visible anchor of a normal layer. The wrapped move returns the edited path in its own plane. Picking compares that path's drop point directly with the target's coordinates in the other plane, using the main view's scale, so visibly aligned anchors can miss each other.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: link picking omits plane mapping outside the wrapped drag
- confidence: sure

## Files read

packages/path-tools/src/constraints/constraintLinks.ts
packages/path-tools/src/constraints/constraintsExtension.ts
packages/path-tools/src/constraints/linkAnchor.ts
packages/path-tools/src/constraints/pathConstraints.ts
packages/path-tools/src/drape/drape.ts
packages/path-tools/src/extremes/addExtremes.ts

<!-- done: 12 findings, files read: 6 -->
