## Alt-drag can create a link that is already broken
- where: packages/path-tools/src/constraints/linkAnchor.ts:146 (linkOps)
- scenario: Alt-drag an anchor with a fixed constraint so the drag also moves a second selected anchor. Put another path's anchor within the link radius of the fixed anchor, a few pixels away from its fixed position. The existing constraint resets the fixed anchor when editOps finishes the placement. The nonempty edit still inserts a coincident link to the other position. The action should fall back to the plain edit if it cannot land the link.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/editAnchors.ts
- size: function
- cause: new link omitted from edit finishing
- confidence: sure

## Link drops prefer a farther anchor on the higher node
- where: packages/path-tools/src/constraints/linkAnchor.ts:111 (linkTargetAt)
- scenario: Drop precisely on an anchor of a lower path while a higher path has an anchor five screen pixels away. With the default six-pixel reach, the higher node wins and displaces the dropped anchor despite the documented nearest-anchor rule.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first matching node used in place of minimum distance
- confidence: sure

## Link drops on framed paths use stored coordinates as world coordinates
- where: packages/path-tools/src/constraints/linkAnchor.ts:203 (linkAnchorAction)
- scenario: Alt-drag an anchor of a data.path node under a parent frame translated 200 pixels to the right onto another node's anchor. The drag preview converts the edited pose back to the parent frame. Reading that preview with pathEditPathOf treats it as world, so the target search looks 200 pixels left of the visible drop and can miss or tie to a different node.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEdit/editAnchors/preview.ts, packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts
- size: function
- cause: world path reconstructed from a stored-frame preview
- confidence: sure

## A successful link drop restores the previous anchor selection
- where: packages/path-tools/src/constraints/linkAnchor.ts:214 (linkAnchorAction)
- scenario: Select one anchor, then Alt-drag a different anchor onto a valid target. The drag selects the pressed anchor, but the link commit calls the delegated drag's cancellation handler, which reselects the old anchor. A subsequent Delete acts on the old anchor. A plain move on a missed drop keeps the pressed anchor selected.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts
- size: function
- cause: cancellation used for successful drag cleanup
- confidence: sure

## Adding a path constraint can break a working link without solving it
- where: packages/path-tools/src/constraints/constraintsExtension.ts:41 (setConstraints)
- scenario: Tie an endpoint of a diagonal line to another path with a coincident link, then add a horizontal constraint to the line. The single-node solve changes the endpoint's y coordinate. The raw store commits it without moving the peer or considering the link, leaving a previously satisfied link broken even though the constraint action reports success.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintLinks.ts, packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: constraint changes bypass linked edit finishing
- confidence: sure

## Transform followers commit a solution that depends on moving the transformed node again
- where: packages/path-tools/src/constraints/constraintLinks.ts:206 (finishLinkedTransform)
- scenario: Tie the two endpoints of A to the corresponding endpoints of B with coincident links, and fix the first endpoint of B. Translate A. The solver can converge by returning A's first endpoint to its old position and moving B's second endpoint. finishLinkedTransform discards the solver's changes to A and applies B's change, even though the first link cannot hold with A left as transformed. The documented failure path leaves the follower unchanged.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts
- size: function
- cause: soft solver holds used for immutable transform results
- confidence: sure

## Setting constraints on a Spiro path feeds its rendered curve back as control geometry
- where: packages/path-tools/src/constraints/constraintsExtension.ts:38 (setConstraints)
- scenario: With Spiro and constraints both enabled, add a fixed constraint to a control point of a Spiro curve with a span rendered by multiple cubics. The action numbers the constraint over the control points, but solveNodeConstraints reads the rendered cubic anchors. Even for a fixed constraint that should leave the curve unchanged, store then passes those cubic anchors back to the Spiro representation as control points, adding points and associating the constraint with the wrong geometry.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/pathConstraints.ts
- size: design
- cause: constraint commands and solves use different path representations
- confidence: sure

## A satisfied Spiro link can be reported as broken
- where: packages/path-tools/src/constraints/constraintLinks.ts:229 (brokenConstraintLink)
- scenario: Link a Spiro control point following a span drawn with multiple cubics to an ordinary path's anchor. Link creation and linked edits number the Spiro path's control anchors. The conflict check uses its rendered cubic anchors, including extra subdivision anchors, so it checks the wrong points and can report the link broken immediately after a successful drop.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/linkAnchor.ts, packages/core/src/domains/paths/editablePath.ts
- size: design
- cause: link diagnostics use rendered anchor numbering
- confidence: sure

## Drape draws the middle of a long straight segment inside the falloff band
- where: packages/path-tools/src/drape/drape.ts:56 (drapeDrag)
- scenario: Select both endpoints of a 300-pixel straight segment and drag with a 50-pixel Drape radius. The overlay shows the whole segment as affected, although only the first and last 50 pixels are within reach. The band computation samples only the two ends of each straight segment and cannot detect the out-of-band interval between two inside samples.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/drape.ts
- size: function
- cause: threshold crossings inferred only from sample endpoint states
- confidence: sure

## One unavailable path disables otherwise usable links in the same component
- where: packages/path-tools/src/constraints/constraintLinks.ts:152 (finishLinkedEdit)
- scenario: Link paths A and B, then also link A to C. Replace C's geometry in place with a node shape that has no editable polygon, retaining its ID. Drag the A anchor tied to B. Encountering C makes finishLinkedEdit return the same result as finding no links, so the fallback edits A alone and can break the still-valid A–B link.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unavailable endpoint aborts the entire linked solve
- confidence: sure

## Add extremes can be enabled when the path editor will reject the split
- where: packages/path-tools/src/extremes/addExtremes.ts:95 (addExtremeAnchorsAction)
- scenario: Install a path-edit extension whose finishEdit refuses changes to anchor count, then open a cubic with an interior extremum. Add extremes advertises itself as enabled after the scratch split. Running it immediately fails commitAnchorEdit's finish check and leaves the path unchanged.
- evidence: read
- severity: low
- fix:
- size: function
- cause: enablement checks the split before extension validation
- confidence: sure

## Files read

packages/path-tools/src/constraints/constraintLinks.ts
packages/path-tools/src/constraints/constraintsExtension.ts
packages/path-tools/src/constraints/linkAnchor.ts
packages/path-tools/src/constraints/pathConstraints.ts
packages/path-tools/src/drape/drape.ts
packages/path-tools/src/extremes/addExtremes.ts

<!-- done: 11 findings, files read: 6 -->
