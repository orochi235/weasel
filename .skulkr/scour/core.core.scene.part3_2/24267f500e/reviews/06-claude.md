## Every layer op resets the touch journal, though its branch is written to note the layer
- where: packages/core/src/core/scene/sceneTouches.ts:98 (noteOp, default branch)
- scenario: `scene.setLayerVisible('main', false)` records `kit:setLayerVisible` with payload `{ layer, from, to }` (layerOps.ts:33); `addLayer`/`removeLayer` carry `{ record, index }`. None has an `id`, so `typeof p.id === 'string'` is false and `journal.reset()` runs, and every reader of `changesSince` rebuilds from the whole scene on each layer toggle, rename or parallax tweak. The branch's comment ("A layer's own record: its visibility, parallax, place or name") says it was meant to note the layer, which would also be wrong as written: noting a layer id as a node id reaches none of the nodes on that layer. Result is correct but never incremental; the intended path does not exist.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/sceneTouches.ts
- size: function
- cause: payload field mismatch (`id` vs `layer`/`record.id`)
- confidence: sure

## `nodeShapeFault` checks `pageRun` but not `page`, `clip`, `units` or `lod`
- where: packages/core/src/core/scene/snapshotShape.ts:66 (nodeShapeFault)
- scenario: a snapshot from a file with `"page": 3` or `"clip": "bogus"` on a node passes `assertSnapshotShape`, and `statedFields` copies it into the spec, so the bad value reaches the scene and fails (or misdraws) wherever it is later read — the "half read" the module header says it prevents. `pageRun` gets `pageLayoutFault`; its sibling `page` gets nothing.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/snapshotShape.ts, packages/core/src/core/pages/pages.ts
- size: function
- cause: validation covers only some stated fields
- confidence: likely

## `serializeNode` writes `pickable: true` though the snapshot type says it is omitted when pickable
- where: packages/core/src/core/scene/statedFields.ts:28 (statedFields)
- scenario: a node added with `pickable: true` serializes with `"pickable": true`; `SerializedNode.pickable` (serializedTypes.ts:51) documents it as omitted when the node is pickable, and `statedFields`' own doc says "a flag states only `true`" while `pickable` is the flag whose default is `true`. Two snapshots of equal scenes differ by this field, so a diff or a content hash of `toJSON` reports a change that is not one.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/statedFields.ts
- size: line
- cause: default-true flag stated on its default
- confidence: sure

## A NaN scroll offset emits a change on every `set`, and never unscrolls
- where: packages/core/src/core/scene/scrollOffsets.ts:55 (createScrollOffsets.set)
- scenario: a wheel handler dividing by a zero-size viewport passes `{ x: NaN, y: 0 }`; `held.x === offset.x` is false for NaN, so each repeat call bumps the generation and emits, and `changesSince` notes the container on every poll. Storing NaN also poisons every child's shown pose.
- evidence: read
- severity: low
- size: line
- cause: no finite check on offset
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

<!-- done: 4 findings, files read: 12 -->
