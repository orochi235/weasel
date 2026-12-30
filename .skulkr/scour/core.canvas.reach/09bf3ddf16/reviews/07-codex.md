## A preinstalled timed color override stops invalidating tiles when its node is inserted
- where: packages/core/src/canvas/reach/animatedPaint.ts:24 (createAnimatedPaintChanges)
- scenario: Install a time-dependent fill with ColorOverrideRegistry.set for an ID before inserting that ID into a tiled scene. Draw once before insertion so the scan records the registry version without finding the ID. Insertion dirties the tile through the scene feed, but subsequent reads return the old live list while the registry version stays fixed. The baked fill stays at its insertion-frame color instead of continuing to animate.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/tileDamage.ts
- size: function
- cause: live override membership is cached against registry versions alone
- confidence: sure

## Removed layers keep receiving damage for the life of the tile sources
- where: packages/core/src/canvas/reach/tileDamage.ts:86 (createSceneTileSources)
- scenario: Keep a tiled SceneCanvas mounted and repeatedly add and remove layers with fresh IDs. Once a layer has been drawn, its source and queue stay in made and queues even after the layer is removed. Neither map can shrink. Every later whole-scene invalidation still visits those abandoned queues. Damage state should follow the live layer stack.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useSceneSlotLayers.ts
- size: function
- cause: layer-source memoization has no removal lifecycle
- confidence: sure

## Clearing a node's LOD thresholds with an empty array makes it disappear in a large scene
- where: packages/core/src/canvas/reach/sceneVisibility.ts:223 (sceneReachSource)
- scenario: Call scene.setLod(id, []) on a painted root leaf. The LOD walk treats zero picks as rendering full detail, but rungsNodeCanShow returns [] and overRungs reports BOX_NONE. With at least 512 nodes and a partially visible root reach, the subtree filter can drop that leaf even though its full paint is in view.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/lod/lodWalk.ts
- size: line
- cause: the reach source and render walk interpret zero LOD rungs differently
- confidence: sure

## Visibility can omit custom paint that expands within a zoom octave
- where: packages/core/src/canvas/reach/sceneVisibility.ts:384 (sceneSubtreeCull)
- scenario: A custom painter shows a world-space annotation extending 100 units to the left once view.scale.x reaches 1.5. Its paintBounds describes the actual paint at the given scale, as the callback contract asks. With at least 512 nodes, place the object off the right edge but its annotation inside the view at scale 1.5. The index asks the callback at scale 1 and drops the entire branch before the exact cull can see the annotation.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/paintCull.ts
- size: design
- cause: octave reuse assumes a monotonic bounds contract the custom callback does not have
- confidence: sure

## A child-list edit can leave a copied stand-in's own reach at its old position
- where: packages/core/src/canvas/reach/reachTree.ts:162 (Tree.apply)
- scenario: A group has a box LOD that skips its children, and its copiesFromPose translates by 100 times node.children.length. Keep its pose fixed and add a child. The touches feed marks the group's child list, so its child-copy images are recomputed, but its own box still holds the old stand-in copies. If the new stand-in is wider than the children and only its outer edge is in view, the visibility index can prune the group. The new stand-in's outer edge can also fall outside tile damage.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/sceneVisibility.ts
- size: function
- cause: child-list changes do not invalidate the own box even when own paint reads that list
- confidence: sure

## A box image may return BOX_NONE without writing any coordinates and the tree still uses them
- where: packages/core/src/canvas/reach/reachTypes.ts:40 (BoxImage)
- scenario: A host implementing the exported reach source returns BOX_NONE for a finite image it wants to omit, following the ordinary meaning of BoxKind. That return type is accepted. Recompute unions the fresh zero-filled output into reach as a box at the origin, and damage treats the same result as a finite copied box. The type should either reject BOX_NONE or give it its documented empty-box meaning throughout.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/reach/boxes2d.ts
- size: design
- cause: BoxImage accepts a box kind its consumers do not handle
- confidence: sure

## Unioning LOD bounds before measuring pixel reach can leave an old stroke in distant tiles
- where: packages/core/src/canvas/reach/tileDamage.ts:171 (withReachPx)
- scenario: A painter has a full rung with an 8-pixel stroke outset and another rung whose paint extends 150 world units beyond that same edge. Both scale samples used by the damage source are dominated by the second rung at that edge (the full rung extends 128 and 8 world units respectively), so the measured extra reach is zero. Set the thresholds so the full rung draws at 1/64. Its stroke then reaches 512 world units, but damage reaches only 214 with the tile gutter. A held tile in the gap can retain stale stroke pixels after a paint edit. Measuring each rung before taking the maximum would preserve the full rung's reach.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/sceneVisibility.ts
- size: design
- cause: a scale-independent rung masks the screen-sized outset in both samples
- confidence: sure

## A disabled conditional copy forces a parallax layer to draw live
- where: packages/core/src/canvas/reach/planeCrossings.ts:42 (crossesPlanes)
- scenario: Use the pose-dependent copiesFromPose pattern in packages/editing/src/actions/insert/insert.copies.test.ts, which returns [] at y=0. Give the group a tiled child on another parallax plane, then set the group back to y=0. The render walk makes no copies, but crossesPlanes still reports a crossing and buildSceneLayers bypasses the tile path on every frame. Tiling should resume when the copy is disabled. A clipFromPose returning null has the same presence-versus-output problem when it is the only clip.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/reach/tileDamage.ts
- size: design
- cause: plane crossing detection tests declarations instead of their current output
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
