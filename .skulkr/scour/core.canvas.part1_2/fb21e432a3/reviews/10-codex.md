## A renderer lease keeps listening to its old canvas after moving to an unavailable canvas
- where: packages/core/src/canvas/canvasRenderer.ts:267 (leaseCanvasRenderer.bind)
- scenario: Bind to a WebGL canvas whose context is already lost, then move the surface to a different canvas that cannot open a context. The first bind installed a restoration listener and the second leaves it installed, retaining the old element and notifying the lease when an unrelated buffer restores. Moving the lease should detach the old listener immediately.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/canvasRenderer.ts
- size: line
- cause: pending restoration cleared only after a successful bind or release
- confidence: sure

## Releasing a lease leaves its pending device notification active
- where: packages/core/src/canvas/canvasRenderer.ts:349 (leaseCanvasRenderer.release)
- scenario: Bind with WebGPU while device acquisition is pending, release the lease, and keep the restoration subscription for reuse of the lease. Device acquisition still emits after release, and a release followed by a bind on a WebGL surface can receive an arrival from the old surface. Only the current binding's wait should notify subscribers.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/canvasRenderer.ts
- size: function
- cause: device wait has no binding lifetime
- confidence: sure

## A fully clipped node can still anchor a range selection
- where: packages/core/src/canvas/centersBetween.ts:32 (centersAmong)
- scenario: Begin with a selected mark, move it wholly outside its ancestor's clip, then extend the range to a visible mark. The query records the clipped mark's box in hits before pickReach rejects it on clipAdmits. The range still spans from that box and can select intervening nodes. An endpoint absent from the completed pick walk should yield an empty range.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/centersBetween.ts
- size: line
- cause: range endpoints checked against provisional hits
- confidence: sure

## Range selection uses the unturned box for a rotated computed path
- where: packages/core/src/canvas/centersBetween.ts:49 (boxQuery)
- scenario: Give a rotated mark a pose override with an asymmetric path displaced from the pose center. Picking tests the path through the pose frame, but the range uses the center of its raw bounds. The mark can enter or miss a range at its old position, and an ancestor clip can reject the mark based on that same old position.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/centersBetween.ts
- size: function
- cause: computed path bypasses the pose frame when boxed
- confidence: sure

## Opposite parent and child rotations cancel a derived path's own turn
- where: packages/core/src/canvas/derivedPath.ts:317 (withoutInheritedFrame)
- scenario: In a composing scene, put a path-derived child with a quarter-turn inside a parent with the opposite quarter-turn. Its world pose has no frame, so withoutInheritedFrame returns the dependency path unchanged and derivedFramePose returns the unturned pose. The derived path should still take the child's own quarter-turn, just as when the parent contributes any other angle.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/derivedPath.ts
- size: function
- cause: absent combined frame conflated with absent child frame
- confidence: sure

## Derived stroke bounds omit the path frame when converting screen pixels
- where: packages/core/src/canvas/drawnBounds.ts:142 (derivedBoundsOf)
- scenario: Draw a computed path with a screen-pixel stroke under a rectangular pose with a 2× horizontal residual transform. The bounds reader supplies screen scale for an identity path frame and then stretches the resulting horizontal stroke extent by 2×. Chrome and content bounds should measure the stroke using the same framed screen scale as the painted path.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/drawnBounds.ts
- size: line
- cause: identity frame passed to inkCtx for derived geometry
- confidence: sure

## A whole-canvas WebGPU refusal also blocks WebGL tile rendering
- where: packages/core/src/canvas/canvasRenderer.ts:269 (leaseCanvasRenderer.bind)
- scenario: Ask to paint a whole canvas with backend 'webgpu' in a browser with WebGL2 but no WebGPU device. After the refusal, mount a pane over the same element and keep the backend preference. Tiles are supposed to use WebGL2, but the early refusal lookup returns null before chooseBackend can select it, so the pane remains blank.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/canvasRefusals.ts, packages/core/src/canvas/canvasRenderer.ts
- size: function
- cause: refusal keyed by requested backend without target mode
- confidence: sure

## Outline clips ignore a presentation override of the container's shape
- where: packages/core/src/canvas/buildSceneTree.ts:301 (buildSceneTree.visitBelow)
- scenario: Use a shape mark as a container with clip: 'outline', then apply a data override changing its shape from a rectangle to an ellipse. SceneCanvas can paint the ellipse while still exposing children in the rectangle's corners. The render walk calls ownClipOf on the stored adapter node, as does ContentLevels.clipBoxOf for bounds. The picking source reads the shown node, so those extra pixels can also disagree with picking.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneTree.ts, packages/core/src/canvas/sceneViewRender.ts, packages/core/src/canvas/sceneSlotWiring.ts, packages/core/src/canvas/contentLevels.ts
- size: design
- cause: clip geometry reads stored presentation data
- confidence: sure

## Fit bounds lay out screen-sized text clips at the wrong parallax zoom
- where: packages/core/src/canvas/contentLevels.ts:91 (ContentLevels.clipBoxOf)
- scenario: At camera zoom 2, put a text container with screen-pixel font size and clip: 'outline' on a plane with zoom: 0. The render walk lays out its clip at scale 1. SceneCanvas's content fit passes camera scale 2, which the bounds walk uses directly for the clip before carrying it out of the plane. Children visible at scale 1 can then be cut out of the fit bounds.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/contentLevels.ts
- size: function
- cause: camera scale supplied to a plane-local silhouette
- confidence: sure

## A mark's children can cover its default label
- where: packages/core/src/canvas/defaultDrawOne.ts:86 (defaultDrawOne)
- scenario: Give a shape mark a label and add an opaque child on the same layer that overlaps the label's anchor. The child covers the label even though the painter's contract puts labels above a container's children. The overChildren wrapper is given only to structural groups.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/defaultDrawOne.ts
- size: line
- cause: overlay order gated by structural group kind
- confidence: sure

## Fit and selection export can crop a default label outside its pose box
- where: packages/core/src/canvas/drawnBounds.ts:100 (inkExtentsOf)
- scenario: Put a long data.label on a small shape. defaultDrawOne paints the label from an inset anchor and defaultPaintBounds treats it as unbounded for culling, but the bounds used for content fit and selection export include only the pose and shape ink. The label can extend beyond the fitted or exported rectangle.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/drawnBounds.ts, packages/core/src/canvas/defaultDrawOne.ts
- size: design
- cause: bounds omit the painter-independent text overlay
- confidence: sure

## A derived container's outline clip applies the inherited turn twice
- where: packages/core/src/canvas/buildSceneTree.ts:301 (buildSceneTree.visitBelow)
- scenario: Put a derived mark with clip: 'outline' and a child inside a rotated group in a composing scene. The derived path comes from already framed dependency poses. The mark's paint cancels the inherited part of its frame, but its clip submits the raw path to ownClipOf with the full painted pose, rotating the outline again. The child is clipped at a different location from the visible outline.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneTree.ts, packages/core/src/canvas/derivedPath.ts, packages/core/src/canvas/contentLevels.ts
- size: function
- cause: computed clip and computed paint use different pose frames
- confidence: sure

## Range selection misses marks visible only through an ancestor's copy
- where: packages/core/src/canvas/centersBetween.ts:54 (boxQuery)
- scenario: Put a copying container beneath an outer clip, with a child outside the clip as authored and translated inside it by a copy. The visible copy can be clicked, but extending a range from that child cannot find its visible box. The range query provides no inCopy method, so pickReach checks only the clipped authored instance.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/centersBetween.ts
- size: function
- cause: range query cannot map into copy frames
- confidence: sure

## Files read

packages/core/src/canvas/buildSceneTree.ts
packages/core/src/canvas/canvasBackend.ts
packages/core/src/canvas/canvasBackendContext.ts
packages/core/src/canvas/canvasExtension.ts
packages/core/src/canvas/canvasProps.ts
packages/core/src/canvas/canvasRefusals.ts
packages/core/src/canvas/canvasRenderer.ts
packages/core/src/canvas/canvasViewProps.ts
packages/core/src/canvas/centersBetween.ts
packages/core/src/canvas/commandRasterizer.ts
packages/core/src/canvas/contentBounds.ts
packages/core/src/canvas/contentLevels.ts
packages/core/src/canvas/contextAttributes.ts
packages/core/src/canvas/copiesAbove.ts
packages/core/src/canvas/defaultDrawOne.ts
packages/core/src/canvas/derivedPath.ts
packages/core/src/canvas/devtoolsLabel.tsx
packages/core/src/canvas/doubleClickTarget.ts
packages/core/src/canvas/drawEnvelope.ts
packages/core/src/canvas/drawnBounds.ts
packages/core/src/canvas/drawnGhosts.fixture.ts
<!-- done: 13 findings, files read: 21 -->
