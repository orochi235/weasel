## Registry `upgrades` run in insertion order, not key order, so merge order decides the upgrade sequence
- where: packages/core/src/core/scene/serialization.ts:165 (upgradedSave)
- scenario: `SceneRegistry.upgrades` is documented (sceneRegistry.ts:30, serialization.ts:160) as running "in key order", and is keyed precisely so that two registries can be merged. `Object.values` gives insertion order for non-integer keys. Take a plugin registry `{ upgrades: { 'b:rename': r1 } }` and an app registry `{ upgrades: { 'a:retag': r2 } }`. Merging `{ ...plugin.upgrades, ...app.upgrades }` runs r1 then r2, and merging them the other way runs r2 then r1. When one upgrade reads a field the other rewrites, the same save loads into two different scenes depending on which spread came first. The existing test (`one`, `two`) uses keys whose insertion order matches their sorted order, so it can't tell the two apart.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/serialization.ts (sort the entries by key), or change the wording in sceneRegistry.ts to "in insertion order"
- size: line
- cause: Object.values insertion order
- confidence: likely

## A snapshot's layer fields are never type-checked, so a malformed `visible`/`locked` loads as a wrong value
- where: packages/core/src/core/scene/snapshotShape.ts:40 (assertSnapshotShape); packages/core/src/core/scene/serialization.ts:46 (layerFromSerialized)
- scenario: the module promises to refuse malformed JSON with a `SnapshotShapeError` and not half-read it, and it does type-check each node's boolean flags. For layers it checks only `id`. A hand-edited or foreign snapshot with `{ "id": "ink", "visible": "false" }` passes the check, and `layerFromSerialized` stores `visible: "false"`, a truthy string, so the layer shows even though the save says it is hidden. `locked: "true"` is stored as a string where the code expects a boolean, `kind: 'user'` with a non-string `name` loads that value as the name, and a non-object `parallax` gets copied through as-is. Nodes have a matching gap: `page`, `lod`, `units` and `clip` are not checked, although `pageRun` is.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/snapshotShape.ts
- size: function
- cause: shape check covers node fields but not layer fields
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
