## Outlining a flat framed rect loses the source frame with the default pose descriptor
- where: packages/core/src/canvas/deps/pathLeaf.ts:49 (storePiece)
- scenario: Outline a vertical stroked path leaf with a zero-width `kind: 'rect'` pose and a nonzero rotation or shear using the default AUTO_POSE_DESCRIPTOR. The outline has width, so storePiece inverse-maps the outline into the source frame and then constructs a fresh rect pose. AUTO's fromBounds returns an unframed RectPath, and its withTransform and withRotation both ignore that pose. The resulting outline draws in the inverse-mapped geometry instead of matching the original stroke.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/autoPoseDescriptor.ts
- size: function
- cause: frame capability changes after fromBounds
- confidence: sure

## A rotated insert can be clipped away despite the keep-on-page rule
- where: packages/core/src/canvas/deps/insertSite.ts:52 (ontoPage)
- scenario: With the pasteboard off, pin an insert to a page spanning x = 0 through 100 and use a custom insert factory that returns a 20 × 2 rect pose at x = -15, y = 20, rotated 90 degrees. The default descriptor returns the unrotated box, which overlaps the page by 5 units, so the site leaves it as is. The drawn box spans x = -6 through -4 and the page clips it away entirely. Placement should use the rotated bounds and shift the visible geometry onto the page.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: page overlap measured before the pose transform
- confidence: sure

## Data-only changes from earlier transform followers disappear from path-extension previews
- where: packages/core/src/canvas/deps/pathEditCommits.ts:203 (createTransformPreview)
- scenario: Register a follower ahead of the path-edit follower that previews a data-only change to B while A is dragged. A path-edit extension whose finishTransform reads B through ctx.node or ctx.path sees B's committed data in the preview because only ids present in poses enter the staged map. At commit the earlier follower's setData op puts B in writtenBy's result, so the same extension sees the new data. For example, a follower changing a reference path in B's data makes an extension that aligns C to B preview the old alignment and commit the new one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview staging iterates pose writes only
- confidence: sure

## A path transform previews a removal without hiding its dependent nodes
- where: packages/core/src/canvas/deps/pathEditCommits.ts:210 (createTransformPreview)
- scenario: A path-edit extension returns `{ id: B, remove: true }` during a drag. C is a separate drawn mark whose dependsOn names B, such as a connector that follows B and another mark. The preview publishes B's id alone, so the canvas keeps drawing C. On release the delete op removes both B and C through the scene's removal closure.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/writtenBy.ts
- size: function
- cause: preview uses explicit removal ids instead of the staged delete closure
- confidence: sure

## Files read

packages/core/src/canvas/deps/insertSite.ts
packages/core/src/canvas/deps/inspection.ts
packages/core/src/canvas/deps/kitSettings.ts
packages/core/src/canvas/deps/layout.ts
packages/core/src/canvas/deps/modeDefaultTool.ts
packages/core/src/canvas/deps/nodeAtPoint.ts
packages/core/src/canvas/deps/operands.ts
packages/core/src/canvas/deps/pathEditCommits.ts
packages/core/src/canvas/deps/pathLeaf.ts
packages/core/src/canvas/deps/poseDescriptor.ts
packages/core/src/canvas/deps/previewPaths.ts
packages/core/src/canvas/deps/selectionSnapshot.ts
packages/core/src/canvas/deps/snap.ts
packages/core/src/canvas/deps/surface.ts
packages/core/src/canvas/deps/transformFollowers.ts
packages/core/src/canvas/deps/view.ts

<!-- done: 4 findings, files read: 16 -->
