## A snapshot's layer flags and user-layer name pass the shape check unchecked, while a node's flags are refused
- where: packages/core/src/core/scene/snapshotShape.ts:40 (assertSnapshotShape)
- scenario: a hand-edited or foreign snapshot with `systemLayers: [{ id: 'a', visible: 'false', locked: 1, kind: 'user', name: 7 }]` passes `assertSnapshotShape` (only `id` is checked per layer). `layerFromSerialized` then stores `visible: 'false'` (truthy, so the layer shows), `locked: 1`, `name: 7`; `serializeScene` writes `visible` only when `=== false` and `locked` only when `=== true`, so the next `toJSON` silently drops them. The same check refuses a node whose `hidden`/`locked` is not a boolean (`nodeShapeFault`), so the two halves of one snapshot answer "is this flag well-formed" two ways. Should refuse with `SnapshotShapeError` naming the layer, as it does for nodes.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/snapshotShape.ts
- size: function
- cause: layer shape check covers only `id`
- confidence: sure

## `statedFields` writes `pickable: true`, which the snapshot type says is never written
- where: packages/core/src/core/scene/statedFields.ts:28 (statedFields)
- scenario: a node added with an explicit `pickable: true` serializes with `"pickable": true`, though `SerializedNode.pickable` (serializedTypes.ts:51) says "Omitted when the node is pickable", and `statedFields`'s own doc says "a flag states only `true`" — for `pickable`, whose default is `true`, the meaningful state is `false`. Two nodes that behave identically serialize differently depending on how they were created, so snapshot diffs and equality checks on `toJSON` report a change that isn't one. Should write `pickable` only when `false`.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/statedFields.ts
- size: line
- cause: pickable stated on any defined value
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

<!-- done: 2 findings, files read: 12 -->
