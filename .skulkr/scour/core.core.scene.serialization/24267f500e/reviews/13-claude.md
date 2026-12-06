## Snapshot shape check lets malformed `lod`, `clip`, `units` and `page` through, so a bad save fails at paint, not at load
- where: packages/core/src/core/scene/snapshotShape.ts:83 (nodeShapeFault)
- scenario: `loadScene` / `scene.loadState` on a snapshot whose node has `lod: {}` (or `lod: 5`, `clip: 'bogus'`, `page: "x"`, `units: 3`). `nodeShapeFault` validates the flags, `pageRun`, `dependsOn` and the fn keys, but not `lod`, `clip`, `units` or `page`. `statedFields` copies them onto the spec as they are (serialization.ts:197), and the node loads. The first frame then calls `nodeLodRungs(node.lod, …)` (canvas/lod/lodWalk.ts:132) on a non-array and throws on every paint, far from the load. Malformed `clip`/`page`/`units` values are stored on the node and misread later. The module's own contract (file header: "refused with a `SnapshotShapeError` … rather than half read") says the load should fail with `SnapshotShapeError` naming the node and field. The same applies to clipboard items, which go through `nodeShapeFault` too.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/snapshotShape.ts
- size: function
- cause: shape check omits the declared object fields
- confidence: likely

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

<!-- done: 1 findings, files read: 12 -->
