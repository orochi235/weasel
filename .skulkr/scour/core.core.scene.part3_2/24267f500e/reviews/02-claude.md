## Every layer op resets the touched-ids journal: `noteOp` reads a layer op's `id`, but layer ops carry `layer`
- where: packages/core/src/core/scene/sceneTouches.ts:100 (noteOp, default branch)
- scenario: `scene.setLayerVisible('main', false)` records `kit:setLayerVisible` with payload `{ layer, from, to }` (layerStack.ts:156, layerOps.ts:33). `noteOp`'s default branch is commented "A layer's own record: its visibility, parallax, place or name" and tests `typeof p.id === 'string'`, which is false for every layer op (`setLayerVisible/Locked/Parallax`, `renameLayer`, `moveLayer` all key on `layer`; `addLayer/removeLayer` on `record`). So each one calls `journal.reset()`, and every index reading `changesSince` (poseFeed etc.) gets `'unknown'` and rewalks the whole scene on a layer toggle or rename. staleReplay.ts:99 reads the same payloads as `layer`, so the two modules answer "which field names the layer" differently. Meanwhile the `p.id` path that does fire is node ops (`kit:setPose`, …), which the comment doesn't describe. Correct output, but the intended narrow note never happens.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/sceneTouches.ts
- size: function
- cause: payload field mismatch (`id` vs `layer`)
- confidence: sure

## `toJSON` writes `pickable: true`, which `SerializedNode` documents as omitted
- where: packages/core/src/core/scene/statedFields.ts:28 (statedFields)
- scenario: a node added with `pickable: true` (or one whose store sets it explicitly) serializes with `"pickable": true`. `SerializedNode.pickable` says "Omitted when the node is pickable", and `statedFields`' own doc says "a flag states only `true`", which for `pickable` (default true) means it should state only `false`. Every other flag (`hidden`, `locked`, `consumesChildren`) is written only in its non-default state. Round-trips correctly; snapshots carry a redundant field and differ byte-for-byte from what the docs promise.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/statedFields.ts
- size: line
- cause: flag written whenever defined, not only off its default
- confidence: likely

## `assertSnapshotShape` lets malformed layer fields through
- where: packages/core/src/core/scene/snapshotShape.ts:40 (assertSnapshotShape)
- scenario: a snapshot from a file with a layer `{ id: 'a', kind: 'user', name: 5 }` or `{ id: 'a', visible: 'no' }` passes the shape check. `layerFromSerialized` then builds a record with `name: 5` or `visible: 'no'` (truthy, so the layer shows). The module's stated contract is to refuse a malformed snapshot with a `SnapshotShapeError` "rather than half read"; node flags get this check (`nodeShapeFault`'s boolean loop), layer flags do not.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/snapshotShape.ts
- size: function
- cause: layer check covers `id` only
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
