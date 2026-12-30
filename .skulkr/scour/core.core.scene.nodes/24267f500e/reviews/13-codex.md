## Nested picking returns a group on a hidden layer
- where: packages/core/src/core/scene/nestedHit.ts:133 (pickable)
- scenario: Put a group on a lower layer and its child on a visible upper layer, then hide the lower layer. The child still paints and is hit, but a plain click resolves to the hidden group. Scene selection drops that id instead of selecting the visible child.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ancestor eligibility omits the visibility gate
- confidence: sure

## Nested picking gives a derived group’s children an extra frame
- where: packages/core/src/core/scene/nestedHit.ts:85 (createNestedHitTester)
- scenario: Adapt a composing scene with getNode, getPose and getParent and pick a child of a non-origin group that derives its pose from its children, such as a group produced by grouping. A child at x=40 under an envelope at x=40 is painted at x=40 but is tested at x=80 with translation composition. The child’s pose is already in the frame above the group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: adapter and world lookup omit envelope frame detection
- confidence: sure

## Persisted history restores unregistered envelopes as frames
- where: packages/core/src/core/scene/nodeFnFields.ts:154 (restoreFn)
- scenario: Add a group with dependsOn set to children and an inline derivePose, and add a child. Persist the edit history, then redo the add from the persisted recording. The derivePose key is null, so the group comes back as a frame and offsets children whose poses were recorded in the frame above it. A missing named derivation already has a stand-in that preserves envelope semantics.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the unregistered-function case discards envelope identity
- confidence: sure

## Nested picking intercepts clicks on annotation layers
- where: packages/core/src/core/scene/nestedHit.ts:95 (readNow)
- scenario: Give the adapter scene.layers via getLayers and put an annotation rectangle above a content rectangle. A click in the overlap hits the annotation, even though annotation layers are documented to pass through content picks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested gates disregard annotation layer metadata
- confidence: sure

## Nested picking misses visible strokes on derived paths
- where: packages/core/src/core/scene/nestedHit.ts:150 (hits)
- scenario: Adapt a scene with a derived connector drawn as a horizontal path with a four-unit stroke. A click one unit off the centerline lands inside the painted stroke but misses the connector because the tester checks only the path’s filled region.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fill containment substitutes for the derived shape’s hit test
- confidence: sure

## A layout moving its container can move an omitted envelope body
- where: packages/core/src/core/scene/layoutPass.ts:192 (heldOmitted)
- scenario: Load a composing scene with an envelope whose derivePose registry key is unavailable, so its body uses its authored pose and its children still share the enclosing frame. A parent layout returns bounds shifted in x and omits the envelope. The pass preserves the world poses of the envelope’s children but shifts the envelope body with the parent, although the layout contract preserves omitted children in world coordinates.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the omitted-node walk visits an envelope’s descendants in place of its own pose
- confidence: sure

## Repeated peer undo retains every incarnation of a locally recorded node
- where: packages/core/src/core/scene/nodeLineage.ts:189 (returned)
- scenario: Keep the local add of a node in one scene’s history and replay another scene’s repeated delete and undo of that node. Each replayed delete remembers the current incarnation and each undo links it to a new object. The local add holds the first object, so every incarnation and its fields stay reachable and a later identity check must traverse the entire chain.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: separate peer replay steps append strong successor links from the last incarnation
- confidence: sure

## A peer deletion of a reused id erases the original node’s undo lineage
- where: packages/core/src/core/scene/nodeLineage.ts:107 (note)
- scenario: Record a local add on a receiver, then replay a peer deleting that node, adding a replacement with the same id and deleting the replacement. Replay the peer undoing all three edits. The replacement’s deletion overwrites the original’s pending restore entry. When the original returns, undoing the receiver’s original add skips it as a different node.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: pending peer removals share a single entry per id
- confidence: sure

## Nested picking can select through an ancestor’s clip
- where: packages/core/src/core/scene/nestedHit.ts:163 (hitLeaf)
- scenario: Adapt a scene with a group using clip: 'outline' and a child rectangle that extends beyond it. Clicking the child’s clipped-off portion returns the group or child, masking a visible mark behind it. The normal scene picker checks ancestor clips before accepting the hit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the leaf scan tests the candidate without applying ancestor clips
- confidence: sure

## Layout arrival reads stale derived poses after departure moves their inputs
- where: packages/core/src/core/scene/layoutPass.ts:259 (runLayoutPass)
- scenario: In a batch that removes one child and inserts another, let depart reposition a surviving mark that a sibling derives its pose from. An arrive strategy placing the new child beside that derived sibling gets its old pose, so it places the arrival beside the sibling’s old location. The sibling updates when the pose writes commit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: direct reads see staged poses, but document derivations still resolve against the unstaged source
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
