## BoxImage accepts an empty result that its consumers read as a finite box
- where: packages/core/src/canvas/reach/reachTypes.ts:40 (BoxImage)
- scenario: A typed reach source reuses its ownBox-style convention and returns BOX_NONE for a copy with no footprint without writing coordinates. reachBoxes unions the zero-filled output as BOX_SOME, adding the origin to reach and damage, and imageGrowth can read coordinates left by an earlier copy. The callback type should exclude BOX_NONE if copies are required to write a finite box or answer BOX_ALL.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/reach/boxes2d.ts
- size: design
- cause: image return type includes an unsupported variant
- confidence: sure

## Timed overrides on newly inserted nodes stop damaging tiles after insertion
- where: packages/core/src/canvas/reach/animatedPaint.ts:24 (createAnimatedPaintChanges)
- scenario: Register a timed fill for a node ID before adding that node to the tiled scene. A damage read while the node is absent caches the registry version without the ID. Insertion damages the node once through the scene feed, but subsequent reads at the unchanged registry version never add it to live and the cached tile stops following its timed color.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/tileDamage.ts
- size: function
- cause: override cache ignores changes in scene membership
- confidence: likely

## A child-list edit leaves the parent's own paint box and tiles stale
- where: packages/core/src/canvas/reach/reachTree.ts:162 (Tree.apply)
- scenario: A custom container painter draws a row of dots based on node.children.length and its paintBounds reports that row. Insert a child far from the dots. The add feed names the new child in ids and the container in parents. Apply refreshes only the container's child index, leaving its own box at the old width. The damage pass also skips the container's own box because it is absent from ids, so a cached tile containing the dots can retain the old row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parent touches invalidate only descendant structure
- confidence: sure

## Empty node LOD arrays prune nodes that the painter draws in full
- where: packages/core/src/canvas/reach/sceneVisibility.ts:223 (sceneReachSource)
- scenario: In a scene with at least 512 nodes, set a visible leaf's LOD with scene.setLod(id, []). createLodWalk treats the empty list as no rung selection and draws full paint. The reach source calls overRungs with no entries, records BOX_NONE, and omits the leaf from a partial-view query even when its full paint is visible.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/lod/lodWalk.ts
- size: line
- cause: index and walker disagree on the empty ladder
- confidence: sure

## Group rung paint with unknown bounds falls back to the group's pose box
- where: packages/core/src/canvas/reach/sceneVisibility.ts:158 (sceneReachSource)
- scenario: Register a group ladder rung with a custom painter that draws a badge beyond the group and omit its optional bounds callback. The default bounds function returns null for the rung, but the reach-only wrapper substitutes the group pose box for an unlabeled group. In a scene large enough to index, pan so the badge is onscreen and the group and its children are offscreen. The index prunes the badge although the rung is drawable and its bounds are unknown.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/defaultDrawOne.ts
- size: function
- cause: unknown rung bounds are treated as absent group paint
- confidence: sure

## Octave reuse prunes paint whose position depends on scale
- where: packages/core/src/canvas/reach/sceneVisibility.ts:384 (sceneSubtreeCull)
- scenario: A custom drawOne and its paintBounds place a label to the right of a symbol below scale 1.5 and to the left above it, reading only view.scale as documented for paintBounds. In a large scene at scale 1.75, position the symbol just beyond the right edge with the left-hand label visible. The index boxes the right-hand placement at scale 1 and can discard the subtree before the current view's exact cull or painter evaluates it.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/paintCull.ts
- size: design
- cause: reuse assumes arbitrary scale-dependent bounds are nested
- confidence: sure

## Removed tiled layer IDs remain in the damage source for its lifetime
- where: packages/core/src/canvas/reach/tileDamage.ts:110 (createSceneTileSources)
- scenario: Keep the same mounted SceneCanvas and tile options while cycling through document layers with fresh IDs, enabling tiles for each new layer through the slot. The source memo is retained while tiling stays enabled and the scene and painter stay the same. Each tile source lookup adds a memo entry and queue, and removing the layer releases neither. Queue entry caps still leave memory and damage dispatch work growing with every layer ever tiled.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas/useSceneSlotLayers.ts
- size: design
- cause: per-layer caches have no retirement path
- confidence: sure

## A wider fixed LOD rung can mask screen-sized stroke damage at low tile levels
- where: packages/core/src/canvas/reach/tileDamage.ts:165 (withReachPx)
- scenario: A node shows its full paint with an 8 px stroke at small screen sizes and a fixed badge extending 80 world units on each side at larger sizes. The badge dominates the union at both sampling scales, so the inferred screen margin is zero. At scale 1/64 the full rung's stroke extends 256 world units. Near a tile boundary it can reach past the sampled box and 64-world-unit gutter into an adjacent tile that remains stale after a paint edit. The pixel margin must bound the stroke of each drawable rung.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/sceneVisibility.ts
- size: design
- cause: unioning rungs before estimating screen margins hides stroke growth
- confidence: likely

## Cached copy maps can lose their old transform before damage is reported
- where: packages/core/src/canvas/reach/boxes2d.ts:42 (affineImage)
- scenario: Use one copiesFromPose callback for two groups and reuse a typed affine tuple as its output, updating its translation from each group's pose. The renderer consumes the current tuple immediately, but affineImage closes over that tuple in each group's reach record. After boxing the second group, editing a child in the first reports old copy damage at the second group's translation. The new pass can report the correct new region after recomputing the first group, leaving stale pixels at the child's old copied location.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stored copy maps retain mutable callback output
- confidence: sure

## Switching a leaf to a none-only ladder can skip its fade-out
- where: packages/core/src/canvas/reach/sceneVisibility.ts:248 (overRungs)
- scenario: Display a leaf with a multi-rung ladder and a nonzero fade duration, let its full rung settle, then edit its LOD to only the none rung. The stateful walker would crossfade from the recorded full rung, but in a large partially visible scene the recomputed reach is BOX_NONE, so the normal indexed walk drops the node before it can draw the outgoing paint.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/lod/lodWalk.ts, packages/core/src/canvas/buildSceneTree.ts
- size: design
- cause: reach includes current rung declarations only
- confidence: likely

## childrenMeeting returns children with unrelated tags on the fully contained path
- where: packages/core/src/canvas/reach/reachTree.ts:239 (Tree.childrenMeeting)
- scenario: Build a reach tree with overlapping children on two tags. Ask childrenMeeting for a region covering both, with wanted containing only the first tag. The containment path returns both children, although the method promises children whose reach meets the query. Move a tagged child outside the query to force the selective path and the unrelated child is filtered, even though neither its box nor its tag changed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: spatial containment bypasses per-child tag filtering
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
