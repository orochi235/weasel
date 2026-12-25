## Changing a container's child list can leave stale tiles for its copies
- where: packages/core/src/canvas/reach/reachTree.ts:76 (ensure)
- scenario: A container's typed copiesFromPose callback uses node.children.length to space a translated copy of its children. Add a child to the container. The touch feed lists the container in parents and the new child in ids. The tree updates the container reach but reports damage only for the child, so tiles containing the old copies of existing siblings stay stale.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/reachCopies.ts
- size: function
- cause: damage omits changed parents and uses live transforms for old child boxes
- confidence: sure

## Layer tags retain every historical layer name
- where: packages/core/src/canvas/reach/sceneVisibility.ts:42 (createLayerTags)
- scenario: In a long-lived editor, repeatedly create and delete layers with unique IDs. The index retains each ID after all 30 dedicated bits have been assigned. Later IDs all resolve to the same fallback bit, so storing them grows memory without changing the lookup result.
- evidence: read
- severity: low
- fix:
- size: line
- cause: overflow layer names are memoized
- confidence: sure

## Visibility pruning can discard a copy that is on screen on another plane
- where: packages/core/src/canvas/reach/sceneVisibility.ts:186 (sceneReachSource)
- scenario: In a scene large enough to prune, put a child at x=0 on a normal layer under a group on a layer whose view scale is twice the normal layer's. The group copies its children by translating 100 units. The draw walk carries the copy across planes and draws it at x=200 in the child's world. The index applies the raw translation and can discard the entire group in a viewport showing only x=200.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/planeCrossings.ts
- size: design
- cause: copy bounds mix plane coordinate systems
- confidence: sure

## A layer-stack edit can reuse bounds from a finer zoom on the wrong layer
- where: packages/core/src/canvas/reach/sceneVisibility.ts:284 (sceneSubtreeCull)
- scenario: Build an index with layers A and B in that order at scales 1 and 0.5. Move B before A and swap their effective scales through their parallax settings. The ordered scale list is still the same. Although the scene changes cause the tree to rebuild, its source still boxes A at 1, so an A node with a thick screen-sized stroke just outside the viewport can disappear at scale 0.5.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: octave key omits layer IDs
- confidence: sure

## Custom view-dependent paint can disappear during a pan
- where: packages/core/src/canvas/reach/sceneVisibility.ts:117 (treeFor)
- scenario: A custom slot draws a world-space annotation pinned to the left edge of the view and supplies a matching paintBounds using view.x. Pan at constant zoom in a scene with 512 or more nodes. The exact per-node cull would accept the annotation at its new position, but subtree pruning tests the box cached at the original view.x and can drop it.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/tileDamage.ts
- size: design
- cause: general paintBounds contract is assumed to be pan-invariant
- confidence: sure

## Time-dependent vertex colors freeze in clean tiles
- where: packages/core/src/canvas/reach/animatedPaint.ts:17 (createAnimatedPaintChanges)
- scenario: Set a vertex-color override once with a supported callback that varies its output with tMs, then redraw successive frames. The live painter resolves that same callback with the current time, but tiled damage goes empty once the registry version stops changing, so the baked color remains frozen until some other edit dirties the tile.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/tileDamage.ts, packages/animator/src/colorRegistry.ts
- size: design
- cause: registry versions detect writes but not clock-dependent paint
- confidence: sure

## Scaled copies can leave stale pixels on low-resolution tiles
- where: packages/core/src/canvas/reach/tileDamage.ts:79 (createSceneTileSources)
- scenario: Paint a child with a screen-sized stroke through a copy that magnifies it by 8, then edit its paint while tiles below scale 1/16 are cached. The copied damage box transforms the coarse bounds, but the extra screen-pixel padding still comes from the uncopied stroke. At sufficiently coarse tile levels, tiles reached only by the enlarged copied stroke can remain clean.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/reachTree.ts, packages/core/src/canvas/reach/reachCopies.ts
- size: design
- cause: copy transforms affect the coarse box but not its screen-space growth
- confidence: likely

## A live crossing can keep deleted crossings in the index indefinitely
- where: packages/core/src/canvas/reach/planeCrossings.ts:61 (on)
- scenario: Keep one clipped child on a tiled layer across planes, then repeatedly add and delete other children on that layer using unique IDs. Each new crossing is appended to the set, while deletion skips ownBox and therefore check. The same layer's on call returns at the first permanent crossing, so it never visits or removes the deleted IDs after it.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/reach/tileDamage.ts
- size: function
- cause: dead IDs are cleaned only during a short-circuiting query
- confidence: sure

## Removed tiled layers keep their damage queues for the lifetime of the view
- where: packages/core/src/canvas/reach/tileDamage.ts:110 (createSceneTileSources)
- scenario: Repeatedly create a layer with a unique ID, enable tiles for it, and remove it while keeping the scene view mounted. Both made and queues retain every previous layer. The damage callback still scans every retained queue and can enqueue more damage for layers that no longer have a reader.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-layer sources are cached without eviction
- confidence: sure

## Subtree pruning can remove visible level-of-detail paint
- where: packages/core/src/canvas/reach/sceneVisibility.ts:183 (sceneReachSource)
- scenario: In a scene with at least 512 nodes, give a mark a coarse Ladder rung that paints a badge extending past the full-detail paint bounds. At low zoom, pan until the badge overlaps the edge of the viewport but the full-detail bounds are outside it. The render walk would draw the badge and deliberately skips its exact per-node cull on this rung. The reach tree rejects the mark before rung selection.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/buildSceneTree.ts
- size: design
- cause: subtree reach uses full-detail bounds for every rung
- confidence: sure

## Explicit identity parallax disables tiles across identical views
- where: packages/core/src/canvas/reach/planeCrossings.ts:24 (planeKey)
- scenario: Put a clip container on a layer with parallax set to { pan: 1, zoom: 1 } and its child on an ordinary tiled layer. Both views track the camera identically, including at a nonzero anchor, so the clip stays fixed relative to the child. The plane keys differ and the tile host switches the child's layer to live rendering.
- evidence: read
- severity: low
- fix:
- size: function
- cause: plane identity compares option encodings instead of their effective transform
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

<!-- done: 11 findings, files read: 12 -->
