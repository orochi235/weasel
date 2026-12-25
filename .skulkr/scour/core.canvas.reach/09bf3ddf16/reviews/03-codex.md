## Moving a child can leave its old copied pixels in tiles
- where: packages/core/src/canvas/reach/reachTree.ts:105 (reportBox)
- scenario: A group uses the node argument of copiesFromPose to select a translation based on its child count. Remove one child from a two-child group with no child-derived pose. The feed names the group as a changed parent, so the reach recomputes, but damage reports only the removed child and uses the new translation even for its old box. Tiles can retain the old copies and miss the new copy of the remaining child.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/reachCopies.ts, packages/core/src/canvas/reach/reachBoxes.ts, packages/core/src/canvas/reach/reachRec.ts
- size: design
- cause: before damage uses live copy transforms
- confidence: sure

## A visibility tree can be reused with the wrong layer scales
- where: packages/core/src/canvas/reach/sceneVisibility.ts:286 (sceneSubtreeCull)
- scenario: Build with layers A and B at octaves 2 and 1. Replace B with C at octave 1 and move B's marks to C. The ordered scale key is identical, so the reused source lacks C and boxes its strokes using A's octave 2 as fallback. C's screen-sized strokes can be culled while visible.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/sceneVisibility.ts
- size: function
- cause: octave cache key omits layer identity
- confidence: sure

## Layer tags retain every overflow layer ID
- where: packages/core/src/canvas/reach/sceneVisibility.ts:42 (createLayerTags)
- scenario: In a long-lived scene, repeatedly add and remove named layers. Once the distinct layer count reaches 30, every subsequent ID gets the same overflow tag but still gets a permanent map entry. The map grows with edit history even if the scene only keeps two layers.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/reach/sceneVisibility.ts
- size: line
- cause: shared overflow tags still allocate per-layer entries
- confidence: sure

## Subtree culling can drop a visible cross-plane copy
- where: packages/core/src/canvas/reach/sceneVisibility.ts:193 (sceneReachSource)
- scenario: At camera origin and zoom 2, a fixed-zoom group reflects its children across x=100 in its zoom-1 plane. A small child at x=90 on the normal zoom-2 layer reflects to x=10 because the mirror axis is x=50 in that plane. The index uses the raw transform and puts the copy at x=110. In a scene large enough to enable pruning, a viewport showing world x=0 through x=20 on the child's layer can drop the group and its visible copy.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/sceneVisibility.ts, packages/core/src/canvas/reach/reachBoxes.ts
- size: design
- cause: copied reach applies transforms in the container's plane to boxes in descendant planes
- confidence: sure

## An explicitly camera-locked layer disables tiles under ordinary clips
- where: packages/core/src/canvas/reach/planeCrossings.ts:23 (planeKey)
- scenario: Put a clipping group on a layer with no parallax options and its child on a layer configured with pan: 1 and default zoom. Both views follow the camera identically, but their plane keys differ, so crossesPlanes forces the child's layer to draw live.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/reach/planeCrossings.ts
- size: function
- cause: identity parallax has separate keys for implicit and explicit configuration
- confidence: sure

## A refused rebuild leaves stale boxes queryable
- where: packages/core/src/canvas/reach/reachTree.ts:66 (ensure)
- scenario: Build the tree, then overwrite or make enough scene edits for the touch feed to return unknown. Call ensure(false), then reachOf for a deleted node or stats to check what remains held. The old record and box are still present although this branch's contract says it forgets every box.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/reach/reachTree.ts
- size: line
- cause: invalidation clears the token only
- confidence: sure

## Removed layers retain their tile damage sources
- where: packages/core/src/canvas/reach/tileDamage.ts:110 (createSceneTileSources)
- scenario: Keep a scene canvas mounted while adding, drawing and deleting tiled layers with fresh IDs. Each requested layer leaves a source and queue in the factory maps after deletion. Every subsequent damage report scans those queues, and full damage can enqueue work for layers that can no longer drain it.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/reach/tileDamage.ts
- size: design
- cause: no removal path for per-layer queue and source entries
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
