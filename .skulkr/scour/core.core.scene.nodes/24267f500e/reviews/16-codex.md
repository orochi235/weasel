## Resizing a frame shifts an omitted envelope that draws at its stored pose
- where: packages/core/src/core/scene/layoutPass.ts:187 (heldOmitted)
- scenario: A framed layout container shifts its origin to x=20 as it grows, and the result omits a child with dependsOn: 'children' whose derivePose returns null. The pass preserves the world poses of the envelope's children but skips rebasing the envelope itself. The envelope draws at its authored pose, which now shifts 20 units despite the strategy leaving it where it was. This also affects restored envelopes with a derivePose stand-in.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: treating an envelope's own pose as outside its parent frame
- confidence: sure

## Saved history can restore an envelope as a frame
- where: packages/core/src/core/scene/nodeFnFields.ts:154 (restoreFn)
- scenario: In a composing scene, delete a group at x=100 whose inline derivePose returns null and whose dependsOn is 'children'. Its child at stored x=120 shares the group's enclosing frame. Save the resulting document and history through JSON, reload, and undo the removal. The missing inline function was recorded as null, so restoreFn only warns. The restored group now defines a frame and the child appears at x=220. The string-key branch already installs a stand-in to preserve the original coordinate space.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing envelope stand-in for unregistered history functions
- confidence: sure

## A later layout turn reads derived poses from before the pass
- where: packages/core/src/core/scene/layoutPass.ts:259 (runLayoutPass)
- scenario: An edit changes a horizontal layout and a second layout whose child derives its pose from a mark in the horizontal layout. The first turn moves the mark. When the second turn measures its derived child, documentPose resolves the mark through the original scene source, so the second strategy gets its old box even though the pass already moved it. A strategy sizing its container around that box can commit the wrong bounds.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/effectivePose.ts
- size: design
- cause: staged poses are visible to frame composition but absent from dependency resolution
- confidence: sure

## Nested picking applies an envelope's pose to its children
- where: packages/core/src/core/scene/nestedHit.ts:85 (createNestedHitTester)
- scenario: Back the nested tester with a composing Scene's stored poses and actual parent links, as the scene-backed adapter in nestedHit.boolean.test.ts does. A group at x=100 derives its pose from its children, so the child stored at x=120 draws at x=120. The tester composes every parent and checks the child at x=220. The painted child misses and a click on empty space can select its group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: world-pose lookup lacks the scene's frame predicate
- confidence: sure

## Reusing an id in peer history loses the earlier node's lineage
- where: packages/core/src/core/scene/nodeLineage.ts:102 (createPeerTakes)
- scenario: Mirror a peer's history steps through scene.replay, as in scene.staleReplay.saved.test.ts, with a locally recorded add for node A. The peer removes A, adds a different node B using the same id, then removes B. Replaying these steps overwrites A's saved take with B's. Undoing the three steps restores A's data but cannot link its restored object to the original A. A subsequent local undo of the recorded add treats restored A as a replacement and skips it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opMemory.ts
- size: design
- cause: peer removals are matched by id alone
- confidence: likely

## A grandchild flag edit can leave a derivation of its containing group stale
- where: packages/core/src/core/scene/nodeStore.ts:113 (createDropWalk)
- scenario: A derived mark explicitly depends on an ordinary group and reads dep.children to count its unlocked children. After the first read, scene.setLocked on a child changes the flag in place. The invalidation never reaches the mark because the group does not itself derive from children. The memo's recursive comparison sees unchanged child identity, data, layer and pose, so the count stays stale.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/depMemo.ts
- size: function
- cause: child field changes escape both dependency invalidation and comparison
- confidence: sure

## Layer metadata exposes mutable parallax values held by the scene and history
- where: packages/core/src/core/scene/layerTypes.ts:11 (LayerRecordBase)
- scenario: Read a layer with parallax from scene.layers and assign its parallax.pan or its anchor.x to adjust the layer. The assignment typechecks even though these scene-owned values are frozen in development. In production it mutates the live layer without a scene edit and can mutate the same value held in a setLayerParallax undo payload.
- evidence: read
- severity: low
- fix: packages/core/src/core/viewport/parallax.ts
- size: design
- cause: readonly layer field exposes a writable object and coordinates
- confidence: sure

## Nested picking can select a child through its ancestor's clip
- where: packages/core/src/core/scene/nestedHit.ts:156 (hitLeaf)
- scenario: Place a 100-by-100 child in a group whose clipFromPose returns a 50-by-50 rectangle starting at (0, 0). At (75, 25), the child passes its leaf hit test and the nested tester returns the group or child. The canvas pick walk rejects the clipped child at that point.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: candidate testing only checks the leaf geometry and flag gates
- confidence: sure

## Nested picking uses an unrotated box for rotated rectangles
- where: packages/core/src/core/scene/nestedHit.ts:153 (hits)
- scenario: With the default descriptor, rotate a rectangle at (0, 0) with width 100 and height 20 by a quarter turn around its center. The tester misses its painted interior at (50, 40) and hits empty space at (10, 10). The world pose retains its rotation, but the rectangle check only uses its original x, y, width and height.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hit test ignores the pose's linear transform
- confidence: sure

## Nested picking misses drawn child copies
- where: packages/core/src/core/scene/nestedHit.ts:156 (hitLeaf)
- scenario: A group uses copiesFromPose to draw its child again 100 units to the right, as supported by the canvas copy walk. Clicking the center of the copy where no original node overlaps returns null from the nested tester. The node contract says a pick on a copy returns the original child, which the nested tester can then use to form the ancestor chain.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: leaf scan visits only authored instances
- confidence: sure

## Files read

packages/core/src/core/scene/layerStack.ts
packages/core/src/core/scene/layerTypes.ts
packages/core/src/core/scene/layoutPass.ts
packages/core/src/core/scene/layoutTypes.ts
packages/core/src/core/scene/layoutWriters.ts
packages/core/src/core/scene/lockGuard.ts
packages/core/src/core/scene/minSize.ts
packages/core/src/core/scene/nestedHit.ts
packages/core/src/core/scene/nodeAsShown.ts
packages/core/src/core/scene/nodeFlags.ts
packages/core/src/core/scene/nodeFnFields.ts
packages/core/src/core/scene/nodeFnTypes.ts
packages/core/src/core/scene/nodeGates.ts
packages/core/src/core/scene/nodeLineage.ts
packages/core/src/core/scene/nodeLod.ts
packages/core/src/core/scene/nodeMemo.ts
packages/core/src/core/scene/nodeStore.ts

<!-- done: 10 findings, files read: 17 -->
