## A separate add from a removal subscriber inherits the removed node's scroll and previews
- where: packages/core/src/core/scene/sessionHost.ts:102 (createSessionHost.forgetGone)
- scenario: Give a group a scroll offset, then remove it while a scene subscriber responds to the removal by adding a group under the freed id. The scene notifies subscribers before its settled callbacks run. By the time forgetGone checks the id, the new group exists, so it retains the old group's view state. These are separate edits, with the subscriber observing the removal between them. The rule for a replacement within one edit does not apply.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/notifier.ts
- size: design
- cause: id presence checked after reentrant subscriber edits
- confidence: sure

## Loading an iframe snapshot shares plain node data with its caller
- where: packages/core/src/core/scene/serialization.ts:199 (currentSpecs)
- scenario: Parse a saved scene in a same-origin iframe and pass its value to loadScene in the parent. Shape validation accepts plain objects from the other realm, but detach only copies plain objects with this realm's Object.prototype or a null prototype. Editing the iframe snapshot's node data afterward edits the live scene without an op or notification. The reverse snapshot operation also hands back that same data object.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/owned.ts
- size: line
- cause: validation and copying use different plain-object predicates
- confidence: sure

## A system layer snapshot accepts a name and silently discards it
- where: packages/core/src/core/scene/serializedTypes.ts:9 (SerializedLayer)
- scenario: Author a typed version 3 snapshot with a layer { id: 'ink', kind: 'system', name: 'Ink' }. Shape validation accepts it and the loader discards the name. The declared type should reject names on system layers, consistent with the layer model and the field's own documentation.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/snapshotShape.ts
- size: design
- cause: independent kind and name fields
- confidence: sure

## Undo can install a rotated pose on a node that has become page structure
- where: packages/core/src/core/scene/staleReplay.ts:103 (createStaleReplay.misfit)
- scenario: Start with a rotated root group, record setting its pose upright, and then mark it as a page run with an untracked setPageRun. Undo the recorded pose change. The stale check only verifies the id, and the replay handler restores the rotation even though setPose refuses that pose on a page run. Undo should preserve the page's upright invariant. A peer replay of the same inverse can also install the rotation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replay checks membership without checking the current page invariant
- confidence: sure

## A peer reparent applies after its recorded source parent has diverged
- where: packages/core/src/core/scene/staleReplay.ts:74 (createStaleReplay.misfit)
- scenario: A sender moves a node from group A to group B while the receiving scene already has that node in group C. The receiver accepts the serialized move, detaches the child from C, and puts it in B. The source-parent check only runs for a sibling reorder. Peer replay should reject the divergent source without changing the receiving scene, as it already does for a reorder.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source-parent precondition only checked for reorders
- confidence: sure

## Undoing a layer add can delete a different layer that reused its id
- where: packages/core/src/core/scene/staleReplay.ts:100 (createStaleReplay.misfit)
- scenario: Record adding an empty user layer named Draft, then remove it and add a new empty user layer named Final with the same id inside scene.untracked. Undo the Draft add. The new layer passes the user-layer and occupancy checks, so undo deletes Final. The history step should skip when the specific layer it added is gone, as it does for a replaced node.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/opMemory.ts, packages/core/src/core/scene/sceneState.ts
- size: design
- cause: structural replay tracks node identity only
- confidence: sure

## savedNodeKind rejects the current snapshot version at its public entry point
- where: packages/core/src/core/scene/serialization.ts:244 (savedNodeKind)
- scenario: Pass scene.toJSON().version and one of its nodes to the documented savedNodeKind helper. The current version is 3, which the signature rejects. The loader itself works around this by passing 2 for a version 3 node. The helper should accept the version produced by toJSON and return the node's saved kind.
- evidence: read
- severity: low
- fix:
- size: function
- cause: public helper still dispatches on the old current version
- confidence: sure

## Files read

packages/core/src/core/scene/sceneSelection.ts
packages/core/src/core/scene/sceneState.ts
packages/core/src/core/scene/sceneTouches.ts
packages/core/src/core/scene/scrollOffsets.ts
packages/core/src/core/scene/serialization.ts
packages/core/src/core/scene/serializedTypes.ts
packages/core/src/core/scene/sessionHost.ts
packages/core/src/core/scene/snapshotShape.ts
packages/core/src/core/scene/snapshotShapeError.ts
packages/core/src/core/scene/specShape.ts
packages/core/src/core/scene/stackIndex.ts
packages/core/src/core/scene/staleReplay.ts
packages/core/src/core/scene/statedFields.ts

<!-- done: 7 findings, files read: 13 -->
