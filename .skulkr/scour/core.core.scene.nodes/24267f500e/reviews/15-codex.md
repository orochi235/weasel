## Nested picking returns a group on a hidden layer
- where: packages/core/src/core/scene/nestedHit.ts:133 (pickable)
- scenario: Hide a lower layer holding a group and leave its child on a visible upper layer. Clicking the child finds its visible geometry, then pickOutermost returns the hidden group. The scene's selection rejects that group, so the click should target the visible child.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ancestor candidate filtering omits the visibility gate
- confidence: sure

## Persisted history restores an unregistered envelope as a coordinate frame
- where: packages/core/src/core/scene/nodeFnFields.ts:154 (restoreFn)
- scenario: Delete a group with dependsOn set to 'children' and an inline derivePose, then load its persisted history and undo the deletion. The function is recorded as null. Unlike the missing named-function branch, this branch restores no stand-in, so the group's children acquire its frame and can jump by the group's stored offset. They should retain their original coordinate space even when the derivation is unavailable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stand-in only installed for missing named registry entries
- confidence: sure

## Nested picking treats annotation layers as content
- where: packages/core/src/core/scene/nestedHit.ts:156 (hitLeaf)
- scenario: Give the adapter scene layer records and put an annotation over a content mark. The reverse scan returns the annotation, while the ordinary scene pick passes through it to the mark, as the annotation layer contract requires.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: leaf scan never checks the layer's annotation flag
- confidence: sure

## Nested picking offsets children by an envelope's pose
- where: packages/core/src/core/scene/nestedHit.ts:85 (createNestedHitTester)
- scenario: Build the declared adapter from a scene with a Cmd+G envelope at x=100 and a child stored at x=100 in the frame above it. With rectangular composition, nested picking composes the envelope's translation and tests the child around x=200 although the scene paints it around x=100. The adapter contract provides the nodes but the lookup never uses them to recognize envelopes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: composition defaults every ancestor to a coordinate frame
- confidence: sure

## Bulk shown-node lookup leaks overrides into document reads
- where: packages/core/src/core/scene/nodeAsShown.ts:178 (nodesAsShown)
- scenario: Pass the result of nodesAsShown(scene.overrides, nodes) to nodesAsShown(documentOf(scene).overrides, shown) during a text draft or visibility preview. The document overrides are empty, so the bulk lookup returns the preview nodes unchanged. The equivalent per-node nodeAsShown call restores the stored data and hidden flag.
- evidence: read
- severity: low
- fix:
- size: function
- cause: empty-table fast path bypasses document restoration
- confidence: sure

## Resizing a layout frame shifts an omitted empty group
- where: packages/core/src/core/scene/layoutPass.ts:192 (heldOmitted)
- scenario: Put an emptied Cmd+G envelope with a background in a frame. A layout fit that shifts and resizes the frame around other children can omit the empty group from its pose map. With no children the envelope draws at its stored pose, but the preservation walk recurses into its empty list and never rebases that pose, so the box moves with the frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the preservation walk skips the envelope's own stored pose
- confidence: likely

## Removing a layer can fail only when wrapped in a batch
- where: packages/core/src/core/scene/layerStack.ts:187 (removeLayer)
- scenario: A layout arranges a locked surviving child after a sibling on a removable upper layer departs. Calling removeLayer directly succeeds because its batch settles while the lock guard is lifted. Calling it inside scene.batch defers the same layout until the guard is restored, so the outer batch refuses the reflow and rolls back the removal.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/arrivalWindow.ts, packages/core/src/core/scene/recorder.ts
- size: design
- cause: temporary lock bypass ends before deferred layer-removal reflow
- confidence: sure

## Changing a node's layer can leave its old painter cached
- where: packages/core/src/core/scene/nodeStore.ts:198 (fieldWritten)
- scenario: Register a high-priority painter whose matches callback claims nodes on the draft layer. After rendering, move a node to the final layer with setLayer. The node keeps its pose, data, kind and identity, and fieldWritten only drops pose-keyed slots. findNodeShape keeps serving its pose-free match for the old layer, so the draft painter still renders the node.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nodeMemo.ts, packages/core/src/canvas/NodeShape.ts
- size: function
- cause: in-place node edits leave the pose-free painter match valid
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

<!-- done: 8 findings, files read: 17 -->
