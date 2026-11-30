# Findings: core.canvas.part1_2

## A container's clip is built at its world pose while its paint (and its children's) is at the drawn pose
- where: packages/core/src/canvas/buildSceneTree.ts:218 (visit)
- scenario: a scene with an output grid (`drawnPose` moves a node) and a clipping frame at a sub-grid offset. The frame paints at `drawn`, and so does each child, but `ownClipOf(node, pose, …)` builds the clip from the unsnapped `pose`. The clip edge sits up to a grid cell off the frame's painted edge, so content is cut short of, or leaks past, the frame as drawn. The clip should come from the same pose the node paints at (`drawn`, computed even when the node has no bucket).
- evidence: read
- severity: low
- fix: packages/core/src/canvas/buildSceneTree.ts
- size: line
- cause: clip and paint read different poses
- confidence: likely

## sceneContentBounds carries a copy-drawing container's own box through its copies, but the walk copies only its children
- where: packages/core/src/canvas/contentBounds.ts:42 (sceneContentBounds)
- scenario: a symmetry group with a `data.background` box (painted by `paintGroupBox`) whose copies fan out. `buildSceneTree.visitBelow` wraps only the container's children in each copy's transform; the container's own paint is drawn once. Here `own = boxOf(node.id)` includes the container's own painted box, so zoom-to-fit and the minimap frame copies of the background that are never drawn. Where the container is on a hidden layer the code already uses only the children's boxes, so the two branches disagree. The visible branch should also union only `childrenOf(node.id).flatMap(shown)`.
- evidence: read
- severity: low
- size: line
- cause: own paint counted as copied content
- confidence: likely

## drawnBoundsOf leaves out a derived node's children, which the non-derived branch includes
- where: packages/core/src/canvas/drawnBounds.ts:174 (derivedBoundsOf)
- scenario: a node that shows a derived path (`dependsOn`, or a pose override carrying a path) and has children it does not consume. `buildSceneTree` paints those children. `drawnBoundsOf`'s pose branch grows the box by `membersExtents` ("a mark's, as far as its own ink and its children's do"). The derived branch returns only the path's box and its stroke, so selection chrome and alignment miss children that reach past the path. It should union the painted members' drawn boxes, as `inkExtentsOf` does.
- evidence: read
- severity: low
- size: function
- cause: derived branch skips member extents
- confidence: likely

## Files read
packages/core/src/canvas/buildSceneTree.ts
packages/core/src/canvas/canvasBackend.ts
packages/core/src/canvas/canvasBackendContext.ts
packages/core/src/canvas/canvasExtension.ts
packages/core/src/canvas/canvasProps.ts
packages/core/src/canvas/canvasRenderer.ts
packages/core/src/canvas/canvasViewProps.ts
packages/core/src/canvas/centersBetween.ts
packages/core/src/canvas/commandRasterizer.ts
packages/core/src/canvas/contentBounds.ts
packages/core/src/canvas/contextAttributes.ts
packages/core/src/canvas/copiesAbove.ts
packages/core/src/canvas/defaultDrawOne.ts
packages/core/src/canvas/derivedPath.ts
packages/core/src/canvas/devtoolsLabel.tsx
packages/core/src/canvas/doubleClickTarget.ts
packages/core/src/canvas/drawEnvelope.ts
packages/core/src/canvas/drawnBounds.ts
packages/core/src/canvas/gestureBounds.ts

<!-- done: 3 findings, files read: 19 -->
