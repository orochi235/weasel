## A timed color override can stop updating after its node enters the scene
- where: packages/core/src/canvas/reach/animatedPaint.ts:24 (createAnimatedPaintChanges)
- scenario: Set a function-form color override for a known node ID while that node is absent, and draw the tiled scene before inserting the node. The insertion damages its tiles once, and the painter reads the override, but the unchanged registry version keeps the ID out of `live` on subsequent frames. The tile keeps the first baked color until another change happens to damage it.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/tileDamage.ts
- size: function
- cause: cached scene membership keyed only on paint registry versions
- confidence: sure

## Removed tiled layers remain in the damage fan-out for the life of the view
- where: packages/core/src/canvas/reach/tileDamage.ts:110 (createSceneTileSources)
- scenario: Keep a tiled scene view mounted while adding, displaying and removing layers with fresh IDs. Each layer that was tiled leaves its source and queue behind. Later whole-scene damage visits every historical queue, and tagged damage can keep filling removed layers' queues once IDs share the overflow tag. Live layers alone should determine the retained queues and fan-out cost.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/sceneViewTiles.ts, packages/core/src/canvas/SceneCanvas/useSceneSlotLayers.ts
- size: design
- cause: per-layer source and queue maps have no retirement path
- confidence: sure

## An empty LOD list drops fully painted nodes from the reach index
- where: packages/core/src/canvas/reach/sceneVisibility.ts:223 (sceneReachSource.ownBox)
- scenario: Set a leaf's LOD to `[]` to clear its rung choices. The snapshot validator accepts the empty array and `createLodWalk.pick` treats it as full paint. The index sends the empty array to `overRungs`, which returns `BOX_NONE`. In a scene large enough to use subtree culling, the leaf disappears when its sibling list is filtered for a partial view.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/lod/lodWalk.ts
- size: line
- cause: empty rung list means full paint to the walk and no paint to the index
- confidence: sure

## A cached stand-in box keeps the old copies when a child is added or removed
- where: packages/core/src/canvas/reach/reachTree.ts:162 (Tree.apply)
- scenario: Use a group whose `copiesFromPose` reads `node.children.length` to place a translated copy, and an LOD box rung that stands in for its children. Add a child while the reach tree is warm. The parent's child reach and copy transforms update, but its own box still includes the old stand-in position because only the child list was marked stale. If the children are all near one edge of a large group, their copied boxes need not cover the new stand-in, so a view of only that stand-in can prune the group.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/reachBoxes.ts
- size: function
- cause: structural invalidation skips the parent's own paint bounds
- confidence: sure

## Octave reuse can cull paint that grows within an octave
- where: packages/core/src/canvas/reach/sceneVisibility.ts:384 (sceneSubtreeCull)
- scenario: A custom painter draws a world-sized annotation beside a node once the view scale reaches 1.5, and its documented `paintBounds` callback includes the annotation at scales where it paints. At scale 1.75 the index only asks for bounds at 1. If the canvas intersects the annotation alone, the subtree is pruned before the exact cull can see it.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/paintCull.ts
- size: design
- cause: a coarse-zoom bound is assumed conservative for arbitrary scale-dependent painters
- confidence: sure

## A fixed-size rung can hide another rung's pixel reach from tile damage
- where: packages/core/src/canvas/reach/tileDamage.ts:171 (withReachPx.ownBox)
- scenario: Use a custom ladder with a compact-pose rung that paints a 32-pixel-wide stroke at low zoom and a different rung that paints a fixed 600-world-unit-wide shape. The fixed shape can contain the stroke at scales 1 and 1/16, so the two rung unions give zero pixel reach. At tile scale 1/32 the first rung can paint beyond that fixed union by hundreds of world units. Changing its paint leaves tiles outside the damage box and gutter stale.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/sceneVisibility.ts
- size: design
- cause: screen-pixel padding measured after unioning bounds across rungs
- confidence: sure

## BoxImage accepts a no-box result that its callers treat as a finite box
- where: packages/core/src/canvas/reach/reachTypes.ts:40 (BoxImage)
- scenario: Implement a custom reach source with a clipped copy that returns the exported `BOX_NONE` when its input falls wholly outside its crop. This typechecks, but `recompute` adds the zero-initialized output as a finite box at the origin, and `copiedBoxes` reports a phantom copy there. The signature should reject this result if image maps are required to supply a finite box or return `BOX_ALL`.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/reach/boxes2d.ts
- size: design
- cause: the return union includes a value excluded by the documented image contract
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

<!-- done: 7 findings, files read: 12 -->
