## Link targeting picks a farther anchor when its node is painted above the closest anchor
- where: packages/path-tools/src/constraints/linkAnchor.ts:111 (linkTargetAt)
- scenario: Drop at (0, 0) with a 6 px reach and unit scale. Place an anchor from the top node at (5, 0) and one from the node below it at (1, 0). Both qualify, but the top node gets the link and the dragged anchor jumps 5 px. The documented nearest-anchor rule calls for the 1 px target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: render-order precedence across nodes
- confidence: sure

## Alt-drag reads a grouped path's preview in the wrong coordinate frame
- where: packages/path-tools/src/constraints/linkAnchor.ts:200 (linkAnchorAction)
- scenario: Translate a group 100 units in x, then Alt-drag a child anchor to world x=120 onto an ungrouped target. The drag returns a stored preview pose in the group's frame, and the link action decodes it directly and searches around x=20 at unit scale. The drop can miss the intended target or snap toward an unrelated path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: local preview pose used as world geometry
- confidence: sure

## Alt-drag can insert a link that is already broken
- where: packages/path-tools/src/constraints/linkAnchor.ts:146 (linkOps)
- scenario: With the constraints extension installed, Alt-drag a fixed anchor at (0, 0). Its solved preview stays fixed, but a target anchor at (4, 0) is within the default reach. The drop requests (4, 0), editOps solves the source back to (0, 0), and the action inserts the coincident link anyway. The link should be inserted only if the committed edit can satisfy it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: new link excluded from the edit solve and acceptance check
- confidence: sure

## Link drops can miss a segment even when it lies within the configured reach
- where: packages/path-tools/src/constraints/linkAnchor.ts:80 (landingOn)
- scenario: At unit scale with 6 px reach, drop at (4, 5) over a horizontal segment from (0, 0) to (100, 0). The endpoint is more than 6 px from the drop, so there is no anchor target. The segment is 5 px away, but segmentAt suppresses the hit because its projected point at (4, 0) lies within 6 px of the endpoint.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorEdits.ts
- size: function
- cause: pointer hit-test endpoint exclusion reused for link placement
- confidence: sure

## Changing a path's constraint list can break existing links without solving them
- where: packages/path-tools/src/constraints/constraintsExtension.ts:41 (setConstraints), packages/path-tools/src/constraints/constraintsExtension.ts:90 (createConstraintsExtension.deleteMark)
- scenario: If an endpoint of a sloped segment is linked coincident to an anchor on another node, add a horizontal constraint to the segment. The standalone solve moves that endpoint and store writes only the open path, breaking the existing link even though the free endpoint alone could have moved to satisfy both. Deleting a mark can also move an anchor when the remaining constraints include one that previously failed.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintLinks.ts
- size: design
- cause: constraint-list changes bypass linked edit finishing
- confidence: sure

## A successful link drop restores the anchor selection from before the press
- where: packages/path-tools/src/constraints/linkAnchor.ts:214 (linkAnchorAction)
- scenario: With anchor 0 selected, Alt-drag unselected anchor 1. The wrapped drag selects anchor 1 on press and keeps it selected when the release falls on empty space. A successful link cancels the same drag for cleanup, restoring anchor 0 even though the link and move commit. A subsequent arrow key acts on anchor 0.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts
- size: function
- cause: cancel cleanup also rolls back selection
- confidence: sure

## Transform followers can be committed from a solution that moved the transformed node
- where: packages/path-tools/src/constraints/constraintLinks.ts:206 (finishLinkedTransform)
- scenario: A's anchor is coincident with a pinned anchor on B and with a free anchor on C. Move A horizontally. The joint solver can relax A back to B and find a solution, but the function discards the solved A path. With additional constraints that move followers in that solve, those paths can be committed even though the caller's actual transformed A breaks their links. For example, give A another anchor linked to a free anchor on D. D follows, while the same solve's correction of A's first anchor is discarded. The documented failure path calls for no follower changes when the links cannot hold with A as moved.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts
- size: design
- cause: solver treats transformed anchors as soft-held and caller discards their corrections
- confidence: sure

## Link diagnostics read spiro curve anchors using control-path indices
- where: packages/path-tools/src/constraints/constraintLinks.ts:229 (brokenConstraintLink)
- scenario: With the spiro representation installed, tie a plain path anchor to a spiro control point after a curve interval subdivided into multiple cubics. The link action and finish solver number the control points, but diagnostics read the rendered cubic's anchors. The same index can name an intermediate cubic endpoint, so a link that holds in path edit is reported broken.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: diagnostics bypass path-edit representations
- confidence: sure

## Moving a frame leaves paths linked to its children behind
- where: packages/path-tools/src/constraints/constraintLinks.ts:195 (finishLinkedTransform)
- scenario: Put a rect-pose path in a frame and link one of its anchors to a free path outside the frame. Move the frame. The child's stored pose is unchanged while its world path moves. The transform finisher receives the frame id, and even if dependency traversal discovers the link, it treats the child as a stationary follower and reads it through the committed parent frame. The external path stays put and the link breaks.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/pathEditCommits.ts
- size: design
- cause: transformed descendants and their new world frames are missing from the solve
- confidence: sure

## Setting a constraint on a spiro control point solves the rendered curve's anchor instead
- where: packages/path-tools/src/constraints/pathConstraints.ts:96 (solveNodeConstraints)
- scenario: Select control points 0 and 1 of a spiro path whose first interval is subdivided into multiple cubic segments, then apply a horizontal constraint. The constraint numbers those two control points, but solveNodeConstraints applies it to rendered anchors 0 and 1, where anchor 1 is an intermediate cubic endpoint. The resulting rendered polygon is then handed to store as if it were a spiro control polygon, so it can introduce control points as well as move the wrong anchor.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintsExtension.ts
- size: design
- cause: standalone constraint solve ignores the active path representation
- confidence: sure

## A link with a pathless endpoint disables otherwise valid links in the same component
- where: packages/path-tools/src/constraints/constraintLinks.ts:152 (finishLinkedEdit), packages/path-tools/src/constraints/constraintLinks.ts:204 (finishLinkedTransform)
- scenario: Connect path A to paths B and C with two independent links, then replace B's geometry with a shape that exposes no editable path while keeping its scene id. Editing or moving A now exits linked propagation as soon as B's missing path is read. A valid link between A and C should still be enforced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one unavailable path aborts the whole connected solve
- confidence: sure

## Undoing Add extremes leaves newly selected indices pointing at different anchors
- where: packages/path-tools/src/extremes/addExtremes.ts:88 (addExtremeAnchorsAction)
- scenario: With no anchors selected, split the first segment of an open path at its sole interior extreme. The new anchor at index 1 becomes selected. Undo restores the old topology but the out-of-band selection remains at index 1, which now denotes the original endpoint of the first segment. A subsequent nudge therefore edits an anchor the user did not select.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEdit/anchorEditing.ts, packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: topology and its selection update use separate history paths
- confidence: sure

## Adding a constraint to a pose-only rectangle can silently do nothing
- where: packages/path-tools/src/constraints/constraintsExtension.ts:38 (setConstraints)
- scenario: Open a fallback-painted mark with a rect pose and no data.path, select two corners and add a constraint. getEditablePath can expose the corners and enable the command because it reads the full scene node. setConstraints instead solves using getNodeShape, which omits kind. The pose-only rectangle classifier requires kind === 'mark', so the solve returns null and the command stores nothing.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/editAnchors.ts
- size: line
- cause: constraint solve receives incomplete editable shape
- confidence: sure

## Files read

packages/path-tools/src/constraints/constraintLinks.ts
packages/path-tools/src/constraints/constraintsExtension.ts
packages/path-tools/src/constraints/linkAnchor.ts
packages/path-tools/src/constraints/pathConstraints.ts
packages/path-tools/src/drape/drape.ts
packages/path-tools/src/extremes/addExtremes.ts

<!-- done: 13 findings, files read: 6 -->
