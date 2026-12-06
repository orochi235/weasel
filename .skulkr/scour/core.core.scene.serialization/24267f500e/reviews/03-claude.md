## Stale replay of `kit:moveLayer` is never checked against the children-above layer order
- where: packages/core/src/core/scene/staleReplay.ts:94-99 (stale, case 'kit:moveLayer')
- scenario: Layers `[A, B]`. A tracked `scene.moveLayer('B', 1)` records `{layer: 'B', from: 0, to: 1}`. Then an untracked edit adds node `c` on layer `B` under parent `p` on layer `A`, which `fits` allows because B is above A. Undo replays the revert `placeLayer('B', 0)`, and `stale` only asks whether `B` still exists, so the replay goes ahead. That leaves `c` on a layer below its parent's, which `Scene.moveLayer` refuses up front through `assertOrderKeepsChildrenAbove` (layerStack.ts:213). The replay should be skipped, as `kit:setLayer` and `kit:move` are when their replay would break the same rule.
- evidence: read (layerStack.ts:206-215; layerOps.ts:74-83; staleReplay.ts:94-99)
- severity: medium
- fix: packages/core/src/core/scene/staleReplay.ts
- size: function
- cause: layer-order check missing from moveLayer staleness
- confidence: likely

## Undoing a `kit:remove` checks the layer order only between detached roots and their parents, not inside the restored subtree
- where: packages/core/src/core/scene/staleReplay.ts:65-70 (stale, case 'kit:remove', !forward)
- scenario: A removal takes group `p` (layer A) and its child `c` (layer B, above A). An untracked `moveLayer` then puts B below A. This is legal at that point because no live node links the two layers. Undo restores `p` and `c` from the snapshot. `fits` checks only `detached` roots against their outside parents, so `c` comes back on a layer below its parent's. The tracked API never allows that state. The replay should be skipped, as an undo of `kit:add` would be.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/staleReplay.ts
- size: function
- cause: inner parent/child pairs not checked with fits
- confidence: likely

## The snapshot shape check validates node flags but not layer flags or the user-layer name
- where: packages/core/src/core/scene/snapshotShape.ts:39-42 (assertSnapshotShape)
- scenario: A snapshot from the wire has layer `{id: 'ink', visible: 'false', kind: 'user', name: 3}`. It passes the shape check, which tests only the layer `id`. `layerFromSerialized` then stores `visible: 'false'`, a truthy string, so the layer renders as shown, and the name is stored as a number. For nodes, `nodeShapeFault` refuses a non-boolean `hidden` or `locked` with `SnapshotShapeError`. Layers should be refused the same way.
- evidence: read (serialization.ts:44-57)
- severity: low
- fix: packages/core/src/core/scene/snapshotShape.ts
- size: line
- cause: layer fields unvalidated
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
packages/core/src/core/scene/stackIndex.ts
packages/core/src/core/scene/staleReplay.ts
packages/core/src/core/scene/statedFields.ts

<!-- done: 3 findings, files read: 12 -->
