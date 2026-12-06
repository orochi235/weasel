## Snapshot layer records are never shape-checked beyond `id`, so a wrong-typed `visible`/`locked`/`kind`/`name`/`parallax` loads silently
- where: packages/core/src/core/scene/snapshotShape.ts:40 (assertSnapshotShape)
- scenario: a snapshot from a file or the wire carries `systemLayers: [{ id: 'a', visible: 'false' }]` (or `locked: 0`, `parallax: 5`, `kind: 'user', name: 7`). `assertSnapshotShape` checks only that each layer is an object with a string `id`; `layerFromSerialized` (serialization.ts:46) then stores `visible: 'false'`, which is truthy, so the layer shows; `serializeScene` writes `visible` only when `=== false`, so the bad value also survives a round trip as "visible". A non-object `parallax` reaches the renderer as-is. The module's own contract ("checked here and refused with a `SnapshotShapeError` naming what is wrong, rather than half read") holds for nodes (`nodeShapeFault` checks every flag's type) but not layers. It should refuse with `layer i has a \`visible\` that is not a boolean`, etc.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/snapshotShape.ts
- size: function
- cause: layer validation stops at `id`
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

<!-- done: 1 findings, files read: 12 -->
