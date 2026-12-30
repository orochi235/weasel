## Timed paint overrides set before insertion stop invalidating tiles
- where: packages/core/src/canvas/reach/animatedPaint.ts:24 (createAnimatedPaintChanges)
- scenario: Set a time-dependent fill override for a node ID and read damage before inserting that node, then insert it with the same ID. The override version stays fixed and the node was absent from the scan that populated `live`. Insertion damages tiles once, but later samples of the override leave the baked color stale.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/tileDamage.ts
- size: function
- cause: animated membership cached solely by registry versions
- confidence: sure

## Tile sources retain a queue for every layer ever requested
- where: packages/core/src/canvas/reach/tileDamage.ts:110 (createSceneTileSources)
- scenario: Keep a SceneCanvas mounted while repeatedly replacing a tiled layer with a new layer ID. Each requested ID is retained by both `made` and `queues` after layer removal. Later edits still fan damage out to the obsolete queues, and the per-queue cap leaves the number of queues unbounded.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useSceneSlotLayers.ts, packages/core/src/canvas/buildSceneLayer.ts
- size: design
- cause: per-layer cache lacks retirement
- confidence: sure

## Child-list edits leave the copied stand-in's own box stale
- where: packages/core/src/canvas/reach/reachTree.ts:162 (Tree.apply)
- scenario: A copying container derives its copy positions from its child count and uses a collapsed rung that paints a stand-in. Insert a child so the copies shift. The feed names the container in `parents`, which refreshes its child reach and images but keeps the own box, including the old stand-in copy positions. An on-screen copy of the stand-in can be pruned if the container's child boxes and old own box miss the view.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/sceneVisibility.ts
- size: function
- cause: child-list invalidation only marks the descendant contribution stale
- confidence: sure

## Octave rounding can cull paint from a scale-dependent custom painter
- where: packages/core/src/canvas/reach/sceneVisibility.ts:384 (sceneSubtreeCull)
- scenario: In a scene large enough to use the index, a custom painter switches from an offscreen path to an onscreen path at scale 1.5. Its matching paintBounds uses the same scale threshold, as allowed by PaintBoundsFn. At scale 1.5 the exact cull sees the onscreen box, but the subtree index asks for the box at scale 1 and drops the node first.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/paintCull.ts
- size: design
- cause: coarse-scale bounds assumed to enclose finer-scale paint
- confidence: sure

## Headless layer filtering can make a same-plane copy cross planes after it was bounded
- where: packages/core/src/canvas/reach/sceneVisibility.ts:238 (sceneReachSource)
- scenario: A container and its child use separate layers with pan 0. Exclude the container layer through the headless view's layerVisibility while keeping the child layer. The walk still draws the child's copies, but its plane lookup treats the excluded layer as the camera plane. At camera x = -1000, a scale-by-two copy moves a child at x = 500 to x = 0 in the child's plane. The reach source uses both authored layer records, boxes the copy around x = 1000, and can prune the container from a view at x = 0 when its own box is also offscreen.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewRender.ts, packages/core/src/canvas/buildSceneTree.ts
- size: design
- cause: visibility reach and render walk use different plane lookups
- confidence: sure

## Tile damage skips parent paint that depends on its child list
- where: packages/core/src/canvas/reach/reachTree.ts:114 (Tree.report)
- scenario: A custom painter draws a container header containing its child count. Add a child in a different tile from the header. The scene feed reports the child in ids and the container in parents. Without copies, the parent-only branch reports no damage for the header, which keeps the previous count.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/reachBoxes.ts
- size: function
- cause: parent-only damage is conditional on copy images
- confidence: sure

## Reach queries discard half-space boundary hits that the BVH preserves
- where: packages/core/src/canvas/reach/reachRegion.ts:17 (regionMeets)
- scenario: Run the boundary case from packages/geom/src/bvh/bvh.test.ts through a wide reach query. The BVH accepts the on-plane point at [1e8, -1e8, -1e-9] for normal [1, 1, 1] and offset 1e-9 using its rounding allowance. The reach filter rejects the same BVH hit because the sum rounds to -1e-9. The same cancellation occurs with ordinary fractional coordinates, such as [0.1, 0.2] against normal [-1, -1] and offset 0.3.
- evidence: read
- severity: low
- fix: packages/geom/src/bvh/bvhQuery.ts
- size: function
- cause: repeated half-space tests use different rounding rules
- confidence: sure

## BoxImage accepts an empty result that its callers treat as painted
- where: packages/core/src/canvas/reach/reachTypes.ts:40 (BoxImage)
- scenario: Implement a BoxImage for a conditional copy and return BOX_NONE without writing output when the copy is absent. This typechecks, but reach recomputation and copy damage read the untouched output as a finite box, adding phantom reach and damage at the origin. The declared return type should exclude BOX_NONE if copy maps can only yield finite or unbounded images.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/reach/boxes2d.ts
- size: design
- cause: return type admits an unsupported box kind
- confidence: sure

## Files read

packages/core/src/canvas/reach/animatedPaint.ts
packages/core/src/canvas/reach/boxes2d.ts
packages/core/src/canvas/reach/planeCrossings.ts
packages/core/src/canvas/reach/reachBoxes.ts
packages/core/src/canvas/reach/reachCopies.ts
packages/core/src/canvas/reach/reachRec.ts
packages/core/src/canvas/reach/reachRegion.ts
packages/core/src/canvas/reach/reachTree.ts
packages/core/src/canvas/reach/reachTypes.ts
packages/core/src/canvas/reach/sceneVisibility.ts
packages/core/src/canvas/reach/tileDamage.ts
packages/core/src/canvas/reach/wideChildren.ts

<!-- done: 8 findings, files read: 12 -->
