## Snapshot shape check leaves `lod`, `clip`, `units` and `page` unchecked, so a malformed save loads and fails later at render
- where: packages/core/src/core/scene/snapshotShape.ts:84 (nodeShapeFault)
- scenario: a saved node with `lod: {}` (or `lod: 5`, `clip: 'rect'`, `page: 3`) passes `assertSnapshotShape`, `currentSpecs` copies it through `statedFields`, and `loadScene`/`loadState` succeed; the first render then reaches `lodWalk` (`packages/core/src/canvas/lod/lodWalk.ts:66`, `lod.map(...)`) and throws a TypeError far from the load. The module's own header promises to refuse a snapshot with a `SnapshotShapeError` "rather than half read until some field turns out not to be there", and it already does so for `pageRun` (via `pageLayoutFault`), flags, `dependsOn` and the fn keys, but not for these stated fields.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/snapshotShape.ts
- size: function
- cause: stated-field validation covers only part of `StatedNodeFields`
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
