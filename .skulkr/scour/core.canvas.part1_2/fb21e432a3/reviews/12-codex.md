## Moving a renderer lease can leave its old canvas subscribed to context restoration
- where: packages/core/src/canvas/canvasRenderer.ts:267 (leaseCanvasRenderer.bind)
- scenario: A lease first binds canvas A while A's WebGL context is lost and renderer construction fails. It then moves to canvas B while B is waiting for WebGPU or cannot open a context. Because A never produced a held renderer and B has not produced one either, A keeps the lease's restoration listener and restoring A can notify B's subscribers.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: pending restoration listener cleared only on successful bind or release
- confidence: sure

## A failed WebGL tile can block a subsequent whole-canvas WebGPU bind
- where: packages/core/src/canvas/canvasRenderer.ts:269 (leaseCanvasRenderer.bind)
- scenario: Bind a tile with backend auto on a canvas where WebGL 2 context creation fails but WebGPU is available. The shared bind forces WebGL 2 and records the failure under auto. A later whole-canvas bind with auto returns before backend selection, so it never tries the available WebGPU context.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/canvasRefusals.ts
- size: function
- cause: refusal keyed by requested backend without the effective tile constraint
- confidence: sure

## Range selection misses children visible only in a copy
- where: packages/core/src/canvas/centersBetween.ts:48 (boxQuery)
- scenario: Put a child at x=0 under a container that translates its copies to x=100, and put an ancestor clip over x=100 only. A press on the copy can reach the child, but shift-selecting a range with that child as an endpoint returns an empty range. The query has no inCopy handler, so pickReach.ts checks the x=0 original against the clip and never visits the painted copy.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: range query omits copy reprojection
- confidence: sure

## Over-children paint can replace a range endpoint's bounds even when clipped away
- where: packages/core/src/canvas/centersBetween.ts:59 (boxQuery)
- scenario: Give a visible group a label above its children that falls entirely outside an ancestor clip, with the group's body inside the clip. When the pick source supplies paintedOver, pickWalk first admits the group, then probes the label. The range query saves the label's bounds before its clip rejects it, and the already admitted group's range endpoint now uses the invisible label's box.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/pickWalk.ts, packages/core/src/canvas/pickReach.ts
- size: design
- cause: bounds recorded before admission and keyed only by id
- confidence: sure

## Range selection boxes rotated derived paths before their rotation
- where: packages/core/src/canvas/centersBetween.ts:50 (boxQuery)
- scenario: A derived connector runs horizontally away from its placeholder origin and has a 90-degree rotation on its own pose. It paints vertically, but range selection uses its horizontal path's bounds for both endpoint placement and clip admission. An ancestor clip encompassing only the painted vertical segment can make the connector unreachable as a range endpoint.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: derived path bounds omit the candidate's pose frame
- confidence: sure

## A derived outline clip can rotate twice through its parent frame
- where: packages/core/src/canvas/buildSceneTree.ts:301 (buildSceneTree.visitBelow)
- scenario: Under a rotated frame, put a derived mark with clip: 'outline' whose path comes from dependencies' painted poses. The mark's painter cancels the inherited frame in withDerivedPaths because the path is already placed. The clip instead feeds that path straight into findShapeSilhouette with the fully composed pose, applying the inherited turn a second time and cutting children against a different outline.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/derivedPath.ts, packages/core/src/canvas/sceneSlotWiring.ts
- size: function
- cause: clip resolution bypasses the derived paint frame adjustment
- confidence: sure

## Content bounds resolve parallax outline clips at the outer camera scale
- where: packages/core/src/canvas/contentLevels.ts:91 (ContentLevels.clipBoxOf)
- scenario: A text container with a CSS-pixel font size clips its children to its outline on a parallax layer whose camera renders at a different scale. The paint walk lays the outline out at the plane's scale. Zoom-to-fit lays it out at the outer scale, then carries that already mis-sized outline out of the plane. It can cut away visible children when computing the fit.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: clip geometry measured before converting scale to its plane
- confidence: sure

## Derived stroke bounds omit the pose frame when resolving pixel widths
- where: packages/core/src/canvas/drawnBounds.ts:142 (derivedBoundsOf)
- scenario: Give a derived path a 4 px stroke and a pose transform stretching one axis by 2. The derived bounds resolve stroke width with a screen map that contains only the camera scale, then stretch the expanded box. The measured stroke can be twice its painted width along the stretched axis. Ordinary path bounds pass their framed box into inkCtx.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: unframed ink context for derived paths
- confidence: sure

## Range selection admits shapes whose bounds alone overlap an ancestor clip
- where: packages/core/src/canvas/centersBetween.ts:63 (boxQuery.clipAdmits)
- scenario: A filled triangle at (0,0), (100,0), (0,100) is under a clip covering just x=80–100 and y=80–100. The clip reveals none of the triangle, but intersects its box. A range with visible endpoints spanning the triangle's center includes the fully clipped triangle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clip admission tests the bounding rectangle instead of the node's region
- confidence: sure

## Updating a clip container's shown data leaves its children clipped to the stored outline
- where: packages/core/src/canvas/buildSceneTree.ts:301 (buildSceneTree.visitBelow)
- scenario: A path mark with clip: 'outline' holds children. A presentation override replaces its data.path with a smaller shape while leaving its pose and override.path alone. The scene-slot painter draws from shown data, but the live tree gives ownClipOf the stored adapter node, so children can still paint in the area the displayed outline lost.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneSlotWiring.ts, packages/core/src/canvas/buildSceneLayer.ts
- size: function
- cause: painter reads shown data while clip silhouette reads stored data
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
<!-- done: 10 findings, files read: 21 -->
