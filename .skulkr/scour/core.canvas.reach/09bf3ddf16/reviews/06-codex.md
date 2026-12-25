## A copied child can disappear when its container and child use different parallax planes
- where: packages/core/src/canvas/reach/sceneVisibility.ts:190 (sceneReachSource)
- scenario: In a scene large enough to prune, put a small child at x=80 on a camera-following layer and its ancestor near the origin on a pan=0 plane with a copy reflecting x about the origin. At unit zoom with camera x=100, the renderer carries the reflection into the child's plane and draws the copy at x=120. The reach only includes the original at x=80 and the uncarried copy at x=-80, so a viewport covering x=100–140 prunes the ancestor before the copy walk. The index must conservatively include the carried copy.
- evidence: read
- severity: medium
- size: design
- cause: copy images applied before accounting for layer planes
- confidence: sure

## Replacing a layer can reuse bounds measured at another layer's zoom
- where: packages/core/src/canvas/reach/sceneVisibility.ts:284 (sceneSubtreeCull)
- scenario: Warm an index with a first layer at octave 1 and a second at octave 1/4. Replace the second with a different layer at octave 1/4 and give it a screen-sized stroke just outside the view. The positional scale key still hits the old tree. Rebuilding it on the layer edit still uses the captured old layer map and measures the new layer's stroke at the first layer's octave. The now-too-small reach can drop visible stroke pixels.
- evidence: read
- severity: medium
- size: line
- cause: layer identity omitted from the octave key
- confidence: sure

## Removing the final parallax plane can strand deleted nodes in the crossing set
- where: packages/core/src/canvas/reach/planeCrossings.ts:52 (createPlaneCrossings)
- scenario: Render many clipped children across two planes, remove the last parallax configuration, then delete those children. The no-plane path skips both per-node deletion and on() cleanup, while layersMoved() keeps the set. The tile source keeps the old IDs indefinitely if parallax stays disabled.
- evidence: read
- severity: low
- size: function
- cause: crossing set survives the transition to no planes
- confidence: sure

## Identity parallax needlessly disables tiles for clipped descendants
- where: packages/core/src/canvas/reach/planeCrossings.ts:24 (planeKey)
- scenario: A clipping group on a regular layer contains a child on a layer explicitly configured with pan=1 and zoom=1. Both layers follow the same camera, yet their keys differ, so the child layer is diverted to live drawing. The same issue affects layers with pan=1 and different anchors.
- evidence: read
- severity: low
- size: function
- cause: raw option keys distinguish equivalent plane mappings
- confidence: sure

## Time-driven vertex colors freeze in settled tiles
- where: packages/core/src/canvas/reach/animatedPaint.ts:17 (createAnimatedPaintChanges)
- scenario: Run animator's cycleVertexColors on a tiled path, then let its tiles finish baking while the cycle is still active. The helper installs one color function and keeps the animator redrawing. The painter evaluates the function at the frame time, but the registry version stays constant, so the tiles keep displaying the color from the last bake. The path should continue changing until the cycle ends.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/tileDamage.ts
- size: design
- cause: registry edits are the sole signal for time-varying paint
- confidence: sure

## Enlarged copies under-invalidate tiles for screen-sized strokes
- where: packages/core/src/canvas/reach/tileDamage.ts:79 (createSceneTileSources)
- scenario: Edit a screen-stroked path under a fixed-size group whose copy magnifies its children fourfold. At tile levels much coarser than 1/16, the path's copied ink extends beyond the transformed coarse box. Reach reporting transforms the box through the copy but the tile source attaches the original path's pixel outset, so tile padding can miss the old or new copied ink. The outset used for copied damage must account for the copy's magnification.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/reachCopies.ts, packages/core/src/canvas/reach/reachTree.ts
- size: design
- cause: copy transforms move boxes without carrying pixel outsets
- confidence: sure

## Tiled layer sources retain queues for removed layers
- where: packages/core/src/canvas/reach/tileDamage.ts:110 (createSceneTileSources)
- scenario: Keep a scene and its tile sources mounted while adding, tiling, and removing user layers with fresh IDs. Every removed layer keeps a source and a queue in the closure. Future scene-wide damage still visits and fills those idle queues, so total storage and damage dispatch cost grow with historical layers even though each queue has its own cap.
- evidence: read
- severity: low
- size: function
- cause: layer caches have no retirement path
- confidence: sure

## Layer tags keep every overflow layer ID indefinitely
- where: packages/core/src/canvas/reach/sceneVisibility.ts:42 (createLayerTags)
- scenario: Add and remove user layers with fresh IDs in a long-lived scene. Once 30 IDs have been assigned, every later ID gets the same fallback tag but still gets a permanent map entry. The fallback tag can be returned without retaining the overflow IDs.
- evidence: read
- severity: low
- size: line
- cause: redundant entries for the shared fallback tag
- confidence: sure

## A declined rebuild leaves the old boxes accessible
- where: packages/core/src/canvas/reach/reachTree.ts:65 (Tree.ensure)
- scenario: Build a reach tree, remove a node, and let the change journal expire before calling ensure(false). It returns false and resets the token, but reachOf still returns the removed node's old box and stats still counts its record. The method's contract says it forgets the boxes when it declines the rebuild.
- evidence: read
- severity: low
- size: line
- cause: token cleared without discarding indexed records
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

<!-- done: 9 findings, files read: 12 -->
