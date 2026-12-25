## Subtree culling can drop a visible copy across parallax planes
- where: packages/core/src/canvas/reach/sceneVisibility.ts:190 (sceneReachSource)
- scenario: In a scene large enough to use the reach index, give a copying group with parallax zoom exponent 2 a child on the camera plane. At camera scale 2 the group plane has scale 4, so a 100-world-unit translation in the group plane moves the child by 200 world units in its plane. The reach tree applies the raw 100-unit translation and can prune the group when a viewport or region contains only the actual copy. The draw walk conjugates the transform between planes and would paint it there.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/reachBoxes.ts
- size: design
- cause: copy transforms applied without layer conversion
- confidence: sure

## Visibility reuse culls custom paint whose bounds move with the viewport
- where: packages/core/src/canvas/reach/sceneVisibility.ts:286 (sceneSubtreeCull)
- scenario: A slot draws a world-space decoration at a fixed screen offset by computing its world position from view.x and returns that same position from paintBounds. After a pan within the same zoom octave in a large scene, the tree keeps the prior pan's bounds and can reject the node before the exact per-node cull sees its current bounds. The paintBounds signature supplies the view and permits this implementation.
- evidence: read
- severity: medium
- size: design
- cause: cached bounds omit view position from their dependencies
- confidence: sure

## Layer tag storage grows with every historical layer ID
- where: packages/core/src/canvas/reach/sceneVisibility.ts:42 (createLayerTags)
- scenario: Repeatedly create and remove layers with unique IDs in a long-lived scene with a visibility index or tile sources. The map retains every historical ID even after the first 30 IDs have consumed all distinct bits and all later IDs receive the same overflow bit.
- evidence: read
- severity: low
- size: line
- cause: redundant overflow tag entries
- confidence: sure

## Time-dependent vertex colors freeze in already baked tiles
- where: packages/core/src/canvas/reach/animatedPaint.ts:17 (createAnimatedPaintChanges)
- scenario: Install a stroke color override with ColorOverrideRegistry.set using the documented function form to vary color with its timestamp. On later canvas frames at steady zoom, the live painter resolves the function at a fresh time, but the tile damage reader returns no IDs because the function stayed registered and the registry version did not move. Existing tiles hold the earlier color.
- evidence: read
- severity: medium
- size: function
- cause: registry revisions stand in for the value of a time-dependent override
- confidence: sure

## Identity parallax settings disable tiling for clips that move with their children
- where: packages/core/src/canvas/reach/planeCrossings.ts:24 (planeKey)
- scenario: Put a clipping group on a layer configured with parallax pan 1 and default zoom and put its child on a normal tiled layer. The view implementation explicitly makes those two planes identical for every camera. Their different keys mark the child layer as crossing, so the tile host draws it live. Explicit anchors on axes with pan 1 likewise split equivalent planes.
- evidence: read
- severity: low
- size: function
- cause: raw parallax options used as effective plane identity
- confidence: sure

## Deleted tile layers retain their sources and keep receiving damage
- where: packages/core/src/canvas/reach/tileDamage.ts:110 (createSceneTileSources)
- scenario: In a long-lived scene view, repeatedly add a uniquely named tiled layer, render it, then remove it. The layer's source and queue remain in made and queues for the lifetime of the view's sources. Scene edits keep iterating those queues and whole-tree invalidations enqueue damage into them even though no layer can drain it.
- evidence: read
- severity: low
- size: function
- cause: per-layer source cache has no layer removal handling
- confidence: sure

## Visibility octave keys can reuse bounds for the wrong layers
- where: packages/core/src/canvas/reach/sceneVisibility.ts:286 (sceneSubtreeCull)
- scenario: Cache a tree for layers A and B at scales 1 and 4, then in one scene edit swap their order and exchange their parallax settings so that B now has scale 1 and A has scale 4. The key is still the same ordered list of scales, so the tree rebuilds through its original layer-to-view mapping. B keeps scale-4 stroke bounds and can prune drawing that reaches into the viewport at scale 1.
- evidence: read
- severity: medium
- size: line
- cause: octave cache key omits layer IDs
- confidence: sure

## Two scale samples can miss screen-sized paint at coarser tile levels
- where: packages/core/src/canvas/reach/tileDamage.ts:169 (withReachPx)
- scenario: A custom painter draws two concentric filled shapes, one with radius 20 world units and one with radius 1 screen pixel. Its paintBounds reports the union using the current view scale. At scale 1 and 1/16 the world shape provides the same bounds, so the tile source reports zero screen-pixel reach. At a 1/64 bake the screen-sized shape provides the actual edge. With a larger screen radius the missed reach can exceed the host's one-texel gutter by several texels. For example, use radii 100 world units and 6 screen pixels: the sampled radius is 100 both times, while the 1/64 radius is 384. Recoloring the node can leave stale pixels in an adjacent tile that contains only that outer band.
- evidence: read
- severity: medium
- size: design
- cause: finite difference over a union can hide the screen-sized contributor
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
