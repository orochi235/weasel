## Removed tiled layers leave their damage sources and queues behind
- where: packages/core/src/canvas/reach/tileDamage.ts:110 (createSceneTileSources)
- scenario: Keep a tiled SceneCanvas mounted and repeatedly add, draw, and remove a tiled layer with a new ID. The sources survive scene edits, and each removed ID stays in both made and queues. Subsequent edits still visit every retired queue, even though the tile host no longer reads those feeds. Retained queues and work grow with the document's layer history.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: per-layer cache has no retirement path
- confidence: sure

## A timed color override registered before insertion never starts invalidating tiles
- where: packages/core/src/canvas/reach/animatedPaint.ts:24 (createAnimatedPaintChanges)
- scenario: Register a timed fill for a known node ID, then let a tiled view read damage before the node is inserted. Add the node with that ID. The insertion invalidates its tile once, and the painter uses the override. The next damage reads see the same registry version and return the old live list, which lacks that ID, so the tile can freeze at the first sampled color.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/tileDamage.ts
- size: function
- cause: live-list cache ignores scene membership
- confidence: sure

## Octave sampling can prune paint that appears at the actual zoom
- where: packages/core/src/canvas/reach/sceneVisibility.ts:388 (sceneSubtreeCull)
- scenario: A custom slot draws a wide annotation beside a mark when view.scale.x reaches 1.5 and returns the corresponding bounds at each view, as PaintBoundsFn allows. In a scene large enough to use the index, put the mark just outside the viewport and its annotation inside at zoom 1.75. The index asks for bounds at zoom 1 and drops the mark before the exact 1.75 bounds can be checked.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/paintCull.ts
- size: design
- cause: bounds API permits scale-dependent geometry without a conservative octave envelope
- confidence: sure

## Child-list edits leave a copied LOD stand-in at its old location in the index
- where: packages/core/src/canvas/reach/reachTree.ts:162 (apply)
- scenario: Give a group a box rung and a copiesFromPose callback that translates by 1,000 units per child, as in the existing child-list damage tests. Add a child without changing the group's pose. The parent entry recomputes descendant images, but the own box containing the group's copied stand-in stays at the old transform. Put the stand-in and children far apart vertically and frame only the new stand-in copy. The updated tree can prune the group while the render walk would paint its stand-in there.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/sceneVisibility.ts
- size: function
- cause: structural parent invalidation leaves the own box clean
- confidence: sure

## Unbounded custom group rungs are pruned against the group's pose box
- where: packages/core/src/canvas/reach/sceneVisibility.ts:158 (sceneReachSource)
- scenario: Register a ladder for a group with a coarse badge rung whose painter draws a badge beyond the group's pose and leaves bounds undefined, as Rung permits. Frame only the badge in a scene with 512 or more nodes. defaultPaintBounds returns null for the rung, but defaultReachBounds replaces that null with the group's pose box. The visibility tree can then drop the group before the coarse painter runs.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/defaultDrawOne.ts
- size: function
- cause: group fallback conflates unbounded rung paint with absent group paint
- confidence: sure

## A tile can retain the old child when a coarse rung changes which children it keeps
- where: packages/core/src/canvas/reach/reachTree.ts:114 (report)
- scenario: A tiled group has a coarse header rung whose keeps callback selects the first title child from its list. Remove that child and let a surviving title in a different tile take its place. The scene feed names the removed child and the parent list, but no surviving child. The report covers the removed title and only reports the parent's reach if it has copy images. The tile where the newly kept title should appear is reused.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/sceneVisibility.ts
- size: design
- cause: damage ignores siblings affected by a rung's child policy
- confidence: sure

## A different rung can mask the screen-sized stroke margin used for tile damage
- where: packages/core/src/canvas/reach/tileDamage.ts:174 (withReachPx)
- scenario: A registered ladder uses the full screen-stroked mark at small sizes and a wider fixed-world summary at larger sizes. Make the summary's bounds enclose the stroked bounds at both sampled scales, 1 and 1/16. The measured padding is zero because both sampled unions are the summary box. At a lower tile level, the full mark's screen stroke can reach beyond that box by more than the tile gutter. Editing the stroke then leaves tiles containing its outer pixels clean.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/reach/sceneVisibility.ts
- size: design
- cause: subtracting rung unions loses the individual screen-space margins
- confidence: sure

## Changing a node's ladder can cull the outgoing rung during its fade
- where: packages/core/src/canvas/reach/sceneVisibility.ts:222 (sceneReachSource)
- scenario: Show a coarse badge rung that paints away from a node's full paint, with fades enabled. While the badge alone is in view, use setLod to replace the thresholds with two rungs that exclude the badge but keep the same registered painter. The walk can fade from the previous badge pick, which it retains in LodState. The index drops the badge's bounds immediately, so the walk never visits the node to paint the outgoing badge.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/lod/lodWalk.ts
- size: design
- cause: index holds only the current ladder while the paint walk uses a previous pick
- confidence: sure

## Memoizing a view-origin calculation hides the dependency from later bounds calls
- where: packages/core/src/canvas/reach/sceneVisibility.ts:220 (sceneReachSource ownBox)
- scenario: A custom painter and its bounds cache a viewport-relative annotation anchor in a WeakMap keyed by View so all marks share one calculation. The first bounds call reads the probe's x and y and is marked unbounded. Later nodes get the same probe and use the cached anchor without reading either getter, so their boxes are cached at the old origin. After a pan in the same octave, those annotations can be culled even though their painter would place them in view.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: origin reads are tracked per call through a shared, cacheable view identity
- confidence: sure

## A disabled copy callback forces a cross-layer subtree to draw live
- where: packages/core/src/canvas/reach/planeCrossings.ts:42 (crossesPlanes)
- scenario: A group on a parallax background has children on a tiled foreground. Give it a copiesFromPose callback that returns an empty list when copies are disabled, as the insert copy test does at pose.y === 0. With copies disabled and no clip, buildSceneTree paints the foreground as authored, but crossesPlanes still reports a crossing. The layer's plane callback returns null, bypassing its tiles even though the baked foreground stays valid across camera movement.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/reach/tileDamage.ts, packages/core/src/canvas/reach/sceneVisibility.ts
- size: design
- cause: callback presence substitutes for evaluating the drawn clip or copies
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

<!-- done: 10 findings, files read: 12 -->
