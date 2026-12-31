---
packages: [core]
---

# 3.19 Saving and loading

A scene saves as a **snapshot**: a plain value holding its layers, its nodes in tree order, and its document
values, which `scene.toJSON()` writes and `loadScene` or `scene.loadState` read back. A snapshot is in-memory
data and may hold typed arrays; the **snapshot codec** turns it into JSON and back. The **document envelope** is
one JSON value holding an encoded snapshot and the undo history paired with it.

Everything here comes from `@weasel-js/core`. The table says which names are also on `@weasel-js/core/engine`,
and which on `@weasel-js/core/json`, the subpath a Node process can load without React or a stylesheet in its
import graph. Nothing on this page needs React except `<SceneCanvas>` baking a saved scene, under
"Static scenes".

| Names | Import from |
|---|---|
| `loadScene`, `LoadSceneOptions`, `specsFromSerialized`, `SpecsFromSerializedOptions`, `isSerializedScene`, `savedNodeKind`, `V1Classifier`, `SkippedKey` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `SerializedScene`, `SerializedSceneV1`, `SerializedSceneV2`, `SavedScene`, `SerializedLayer`, `SerializedNode`, `SerializedNodeV1`, `StatedNodeFields`, `statedFields`, `SerializedDoc` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `SnapshotShapeError`, `SnapshotKeyError` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `SceneRegistry`, `NodeUpgrade`, `SavedNode`, `UNION_OF_CHILDREN`, `unionOfChildren`, `CLIP_NOTHING`, `BOOLEAN_OF_CHILDREN` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `localizeWorldPoses`, `worldPosesOf`, `localizeInScene`, `PlacedSpec` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `unionOfChildrenVia` | `@weasel-js/core` |
| `encodeSnapshot`, `decodeSnapshot`, `stringifySnapshot`, `parseSnapshot`, `snapshotReplacer`, `Encoded`, `SnapshotText` | `@weasel-js/core` and `@weasel-js/core/json` |
| `encodeSceneDocument`, `decodeSceneDocument`, `pairHistory`, `restorePairedHistory`, `sceneFingerprint`, `SCENE_DOCUMENT_FORMAT`, `SCENE_DOCUMENT_VERSION`, `SceneDocumentEnvelope`, `SceneDocument`, `PairedHistory`, `PersistedScene`, `HistoryRestore` | `@weasel-js/core` |
| `SCENE_HISTORY_FORM`, `SerializedSceneHistory` | `@weasel-js/core` and `@weasel-js/core/engine` |

The envelope is not on `@weasel-js/core/json`: it is typed against the scene, whose types reach React.

What history is, and how `serializeHistory` and `restoreHistory` behave, is [§3.13](13-history-on-a-scene.md);
storage backends are [§2.6](../02-foundations/06-storage.md). Document values and the declared node fields are
[§3.11](11-document-values.md); local and world poses and compositions are [§3.5](05-poses-and-frames.md);
what the registered functions compute is [§3.7](07-derived-nodes.md), [§3.8](08-what-a-container-does-for-its-children.md),
and [§3.9](09-layout.md); the registry package is [§2.3](../02-foundations/03-registries.md). Writing a scene
to another format is Part 9 ([§9.1](../09-data-in-and-out/01-documents-in-storage.md) and after).

## Snapshots

| Call | Returns | What it does |
|---|---|---|
| `scene.toJSON()` | `SerializedScene` | The current state at version 3. History is not captured. |
| `loadScene(json, options?)` | `Scene` | A new scene built from any `SavedScene`, with an empty history. |
| `scene.loadState(json, opts?)` | `void` | Replaces this scene's nodes, layers, and document values in place, so holders such as `<SceneCanvas>` keep their reference. |
| `isSerializedScene(value)` | `boolean` | Whether `value` has `version` 1, 2, or 3 and a `nodes` array: a snapshot, as against a live scene. |
| `specsFromSerialized(json, registry, opts?)` | `AddNodeSpec[]` | The reader both loads share: checks the shape, runs node upgrades, resolves registry keys, and localizes an older save's world poses. |
| `savedNodeKind(version, node, classify?)` | `'mark' | 'group'` | The kind a saved node loads as (see "Versions"). |

- **`toJSON` copies.** Poses, `data`, and declared fields are copied, plain values and typed arrays alike, so a
  snapshot is the caller's to edit and stays as it was through later edits. Loading copies in the same way.
- **`toJSON` throws on an unregistered function.** A node whose function field holds a function the scene's
  registry has no key for throws `Scene.toJSON: node '<id>' has <field> but no matching registry key.`
- **A load checks before it builds.** Both loads throw `SnapshotShapeError` on a malformed snapshot or an
  unsupported version, and `SnapshotKeyError` on an unknown registry key. Per `loadScene`'s doc comment they
  also throw on a tree the scene refuses, such as a subtree across layers or an unknown layer id.
- **`loadScene` without `composition` throws on a nested pose that is not a rect,** naming the node, because
  the default `RIGID_POSE_COMPOSITION` reads rects only ([§3.5](05-poses-and-frames.md)).
- **A `quantize` rule** runs its `stored` step over every loaded node when the snapshot's document values hold
  an output grid ([§3.12](12-changing-a-scene.md#quantizing)).

### `loadState`

- **All or nothing.** It reads and checks the whole snapshot, then builds it once as a dry run, before
  touching live state. A bad snapshot throws and leaves the scene as it was.
- **Refused mid-edit.** Inside `batch`, `untracked`, `applyBatch`, or an undo it throws
  `Scene: cannot loadState inside another edit`; with a journal open it throws
  `Scene: cannot loadState while a journal is open`.
- **What it resets.** History is cleared, as `loadScene` starts with none. Every pose override is cleared.
  Selected ids the snapshot does not hold leave the selection. Every node is a new node afterward, so its
  `incarnation` token changes even where its id is kept.
- **One notification.** It bumps `getVersion()` and notifies subscribers once.
- `opts` are `SpecsFromSerializedOptions` without `composition`: the scene reads with its own.

### Options

| `LoadSceneOptions` | Default | Meaning |
|---|---|---|
| `registry` | `{}` | The `SceneRegistry` keys resolve against, with the kit's entries under it. |
| `composition` | `RIGID_POSE_COMPOSITION` | How poses compose; also how an older save's world poses are made local. |
| `opRegistry`, `historyLimit`, `coalesceWindowMs`, `generateId`, `ops`, `layoutFrame`, `quantize` | As `createScene` | Scene settings a snapshot does not carry ([§3.1](01-a-scene.md)). |
| The `SpecsFromSerializedOptions` fields | Below | How the nodes are read. |

| `SpecsFromSerializedOptions` | Default | Meaning |
|---|---|---|
| `unknownKeys` | `'throw'` | `'skip'` loads a node whose registry key is unknown without that function, for a save that outlived the code that registered it. |
| `onSkip(skipped)` | None | Hears each key `'skip'` leaves out, as a `SkippedKey`: `{ id, field, key }`. |
| `classifyV1(node)` | None | What a version 1 `container` loads as, `'mark'` or `'group'`. Without it, a group. |
| `composition` | `RIGID_POSE_COMPOSITION` | How a version 1 or 2 save's world poses are made local. A scene passes its own. |

## The JSON shape

`SerializedScene` is the shape `toJSON` writes.

| Field | Shape | Meaning |
|---|---|---|
| `version` | `3` | Version 3 stores a child's pose in its container's frame. |
| `systemLayers` | `SerializedLayer[]` | The whole layer stack, system and user layers alike, in order. The name predates user layers and is kept so existing snapshots parse. |
| `nodes` | `SerializedNode[]` | Every node, in tree preorder. |
| `doc` | `Record<string, unknown>` | The document values, JSON only. Omitted when the scene has none. |

| `SerializedLayer` | Written | On load |
|---|---|---|
| `id` | Always | Required, a string. |
| `visible` | Only when `false` | Default `true`. |
| `locked` | Only when `true` | Default `false`. |
| `parallax` | When set | `pan` a number or `{ x, y }`; `zoom` and `anchor` likewise when present. |
| `annotation` | Only when `true` | A boolean. |
| `kind` | `'user'` on a user layer only | A layer with no `kind` loads as a system layer, which every layer in a save written before layer kinds was. |
| `name` | On a user layer | Default the layer's `id`. |

| `SerializedNode` | Written | Meaning |
|---|---|---|
| `id`, `kind`, `layer`, `pose`, `data` | Always | `kind` is `'mark'` or `'group'`. `pose` and `data` are whatever the scene's `TPose` and `TData` hold; a custom pose may be `null`. |
| `parent` | On a child | Omitted for a root. |
| `dependsOn` | When it names something | A list of ids, or `'children'`. |
| `pickable` | Only when `false` | |
| `hidden`, `locked`, `consumesChildren` | Only when `true` | |
| `units`, `clip`, `page`, `pageRun`, `lod` | When stated | As the node declares them. |
| `clipFromPoseKey`, `copiesFromPoseKey`, `derivePathKey`, `derivePoseKey`, `layoutKey` | When the node has the function | Its key in the registry (see "Function fields"). |

The declared fields come from `statedFields(node, copy?)`: each present only when stated, and a flag only off
its default, so an unstated field keeps the scene's default when the snapshot loads. It is also what a copy of
a node carries besides its kind, layer, pose, data, and functions.

### The shape check

A snapshot is JSON from a file or the wire, so it is checked before anything reads it, and refused with a
`SnapshotShapeError` whose message starts `Scene: malformed snapshot:` and names the layer or node at fault.
The check refuses:

- a value that is not a plain object, a `version` other than 1, 2, or 3, or `systemLayers` or `nodes` that is
  not an array, and a `doc` that is not an object;
- a layer with no string `id`, a `kind` other than `system` or `user`, a `name` that is not a string, a
  `visible`, `locked`, or `annotation` that is not a boolean, or a malformed `parallax`;
- a node that is not an object, or has no string `id`, a `kind` other than `mark` or `group` (any kind on
  version 1), no string `layer`, no `pose` at all, a `parent` that is not a string or `null`, or a `dependsOn`
  that is neither `'children'` nor a list of strings;
- a node flag that is not a boolean, a `pageRun` that `pageLayoutFault` refuses or whose `pasteboard` is not a
  boolean, a `page`, `clip` (only `'outline'`), `units`, or `lod` of the wrong shape, and a registry key that is
  not a string.

`data` is not checked: it is the app's. A hole in a list is checked as `undefined`.

## Typed arrays and numbers

A snapshot (`toJSON`, `serializeHistory`) is in-memory data that a structured clone carries as it is, typed
arrays included. Its encoded form is JSON, written by the codec.

| Function | Meaning |
|---|---|
| `stringifySnapshot(value)` | `value` as JSON text, a `SnapshotText<T>`. |
| `encodeSnapshot(value)` | `value` encoded as a JSON value, an `Encoded<T>`: what `stringifySnapshot` writes, as `JSON.parse` reads it back. |
| `parseSnapshot(text)` | The value `text` encodes, decoded. |
| `decodeSnapshot(value)` | A decoded copy of an encoded value. `value` is left as it is. |
| `snapshotReplacer` | The `JSON.stringify` replacer the codec writes with, for a writer that stringifies a larger value of its own, such as a clipboard payload, with snapshots inside it. |

| In memory | Encoded |
|---|---|
| A typed array of numbers | `{ "__ta": tag, "data": [...] }`, the tag one of `i8`, `u8`, `u8c`, `i16`, `u16`, `i32`, `u32`, `f16`, `f32`, or `f64` (from `@weasel-js/geom`). |
| `BigInt64Array`, `BigUint64Array` | The same shape with tag `i64` or `u64`, respectively, and decimal strings in `data`. Malformed entries read as zero. |
| `NaN`, `Infinity`, `-Infinity`, `-0` | `{ "__num": "Infinity" }`, by name. Inside a tagged array, the bare name. |
| A value of the consumer's that the decoder would misread as a tag, a wrapper, or a legacy path array | Wrapped as `{ "__raw": value }`. The decoder takes the wrapper off and decodes what is inside without reading it as a tag. |

- **`Encoded<T>` and `SnapshotText<T>` are branded types,** distinct from `T`, so a decoded snapshot cannot be
  stored as JSON, nor an encoded one loaded, by mistake.
- **Older saves.** A path's `commands` and `coords` written untagged, as a plain array of numbers or an object
  keyed `0`, `1`, and so on, decode as a `Uint8Array` and a `Float32Array`. A `null` in one reads as `0`.
- **Depth.** `decodeSnapshot` throws `SnapshotShapeError` on a value nesting more than 1000 levels deep.
- **Neither load decodes.** `loadScene` and `loadState` read a decoded snapshot. A file holding tagged values
  goes through `decodeSnapshot` or `parseSnapshot` first; `decodeSceneDocument` does it for an envelope.

## The document envelope

```ts
interface SceneDocumentEnvelope<TData, TLayer extends string, TPose> {
  format: 'weasel/scene-document';   // SCENE_DOCUMENT_FORMAT
  version: 1;                        // SCENE_DOCUMENT_VERSION
  scene: Encoded<SerializedScene<TData, TLayer, TPose>>;
  history?: PairedHistory;           // { scene: string; history: Encoded<SerializedSceneHistory> }
}
```

A history is recorded against one tree, so it is saved with a **fingerprint** of the scene it was saved
beside, `PairedHistory.scene`, and restores only onto a scene whose state has that fingerprint.

| Function | Meaning |
|---|---|
| `encodeSceneDocument(scene, { history? })` | The envelope. The scene is encoded once, for the envelope and the fingerprint. The history is paired unless `history` is `false`. |
| `decodeSceneDocument(value)` | A `SceneDocument`: `scene`, a decoded `SavedScene` ready to load, and `history`, still encoded. |
| `pairHistory(scene)` | The scene's history encoded and paired with its current state, for a host that stores the two apart. |
| `restorePairedHistory(scene, paired, options?)` | Restores the history when the scene's state has its fingerprint, and answers a `HistoryRestore` (`'restored'`, `'unpaired'`, `'mismatched'`, or `'stale'`; [§3.13](13-history-on-a-scene.md#the-document-envelope)). |
| `sceneFingerprint(snapshot)` | The snapshot's encoded text's length and a 53-bit hash of it, equal for two snapshots that encode to the same JSON. |

`encodeSceneDocument`, `pairHistory`, and `restorePairedHistory` take any `PersistedScene`: an object with
`toJSON`, `serializeHistory`, and (for the restore) `restoreHistory`. A `Scene` is one.

- **`decodeSceneDocument` throws `SnapshotShapeError`** with `Scene document: not a weasel/scene-document
  envelope` on a value with another `format`, `Scene document: unsupported version <v>; version 1 is supported`
  on another `version`, and the snapshot shape check's error on a malformed scene. A `history` that is not a
  paired one is left out rather than refused.
- **The scene's own older versions** pass through the decode as they are, and the load reads them.
- **Order.** Load the decoded scene, run any migration of the app's own data, then `restorePairedHistory`. A
  migration that changed the content leaves a `'mismatched'` history, which is not restored.
- **Three versions.** The envelope's version, the snapshot's `version`, and the history's form
  (`SCENE_HISTORY_FORM`, `4`) are separate, and each is checked on its own.
- Neither `encodeSceneDocument` nor `pairHistory` is to be called mid-`batch`: the open batch's ops are not yet
  recorded.

## Function fields

Five node fields hold live functions (or, for `layout`, a strategy object), which travel through neither a JSON
snapshot nor a serializable op payload. Each is saved as a string key into the scene's `SceneRegistry`, the
one passed as `createScene({ registry })` or `loadScene(json, { registry })`, and resolved back on load.

| Node field | `SceneRegistry` table | Key in a saved node | Key in an op payload |
|---|---|---|---|
| `clipFromPose` | `clipFromPose` | `clipFromPoseKey` | `clipKey` |
| `copiesFromPose` | `copiesFromPose` | `copiesFromPoseKey` | `copiesKey` |
| `derivePath` | `derivePath` | `derivePathKey` | `derivePathKey` |
| `derivePose` | `derivePose` | `derivePoseKey` | `derivePoseKey` |
| `layout` | `layout` | `layoutKey` | `layoutKey` |

`SceneRegistry<TPose, TData, TLayer>` has one optional `Record<string, …>` per table, and `upgrades` (see
"Versions"), which is not a function field and is never written to a save. A scene writes a key by looking the
function up by identity in the table, so the function on the node has to be the very one registered.

### The kit's entries

Every scene's registry is the consumer's entries over the kit's. A document holding a function the kit
attached, such as a grouped container's derived pose, loads in any scene, and the consumer's entry wins a
collision. `scene.registry` is the merged registry.

| Key | Table | Function |
|---|---|---|
| `UNION_OF_CHILDREN` (`'kit:unionOfChildren'`) | `derivePose` | `unionOfChildren`: a container's pose as the box around its members, for rect poses only. |
| `BOOLEAN_OF_CHILDREN` (`'kit:booleanOfChildren'`) | `derivePath` | `booleanOfChildren`: a boolean group's path ([§3.7](07-derived-nodes.md#boolean-groups)). |
| `CLIP_NOTHING` (`'kit:clipNothing'`) | `clipFromPose` | `clipNothing`. |
| `PAGE_CLIP` (`'core:pageClip'`) | `clipFromPose` | `pageClip` ([§3.10](10-pages.md)). |
| `PAGE_RUN` (`'core:pageRun'`) | `layout` | `PAGE_RUN_LAYOUT` ([§3.10](10-pages.md)). |

A scene whose poses are not rects registers `unionOfChildrenVia(descriptor)` under `UNION_OF_CHILDREN` so its
groups track their members.

### Missing keys

| When | What happens |
|---|---|
| `toJSON` on a node whose function has no key | Throws (see "Snapshots"). |
| A load meets a key no table holds | Throws `SnapshotKeyError`, with `id` (the node), `field` (such as `clipFromPose`), and `key`: `Scene: unknown <field> key '<key>'. Register a function with this key in the registry option.` |
| The same, with `unknownKeys: 'skip'` | The node loads without that function, and `onSkip` hears `{ id, field, key }`. |
| Replaying or undoing a history op naming one | Warns, and restores the node without the function ([§3.7](07-derived-nodes.md#saving-a-derivation)). |

## Versions

| Snapshot `version` | Written | Read as |
|---|---|---|
| `3` | By `toJSON` | Poses as stored: a child's pose in the frame of its nearest container that defines one. |
| `2` | Never | Every pose is world, and is made local on load. |
| `1` | Never | As version 2, and its kinds were `leaf` and `container` (`SerializedNodeV1`). |

- **World poses made local.** After reading a version 1 or 2 save, the loader passes its specs through
  `localizeWorldPoses(specs, composition)`, which makes each pose local to the frame it is stored in. A spec
  under a singular frame keeps the pose it has, since a load cannot refuse. `worldPosesOf` is its inverse, and
  `localizeInScene` does the same for specs landing in a live scene, for an importer that measured in world
  ([§3.5](05-poses-and-frames.md)).
- **Version 1 kinds.** `savedNodeKind` loads a `leaf` as a mark and a `container` as `classifyV1` says, else as a
  group. A version 1 container that loads as a group with no `clipFromPose` gets `clip: 'outline'`, which is how
  version 1 clipped it.
- **Node upgrades.** `registry.upgrades` is a keyed record of `NodeUpgrade`s, `(node: SavedNode) => SavedNode`,
  run on every saved node before it loads: the way a package renames a field of its node data, or a registry
  key, without breaking saves written under the old name. They run after the shape check, in key order, and the
  result is checked again. An upgrade returns a new node, never changes the one it is handed, and returns a node
  already in the current shape as it is. Keyed, so merging two registries that carry the same one keeps one copy.
- **Pages kept as a document value.** A scene saved before pages were nodes keeps its pages as the document
  value `'core:pages'`. No load converts it; the app calls `adoptLegacyPages(scene)` after loading
  ([§3.10](10-pages.md#pages-saved-as-a-document-value)).
- **The envelope and history** carry versions of their own (see "The document envelope").

## What is not saved

The snapshot holds the document only: nodes, layers, and document values. These are session state, and never
appear in `toJSON`:

| State | Saved? |
|---|---|
| Pose overrides ([§3.15](15-overrides.md)) | Never: not in `toJSON`, not in history. `loadState` clears them. |
| Selection ([§3.16](16-selection.md)) | Not in `toJSON`. It rides on history entries, so undo and redo put back the selection an edit was made under. |
| Scroll offsets | Never recorded or serialized. |
| An editing session's own state ([§3.17](17-editing-sessions.md)) | Never in `toJSON` or history. |
| The undo history | Not in `toJSON`. Saved beside the snapshot through `serializeHistory` or the envelope. |
| Scene settings (`composition`, `registry`, `historyLimit`, and the rest) | Not in the snapshot. Passed again to `loadScene`. |

## Static scenes

A `*.scene.json` file is a snapshot written by hand or by `toJSON`, imported as data. The site's demos keep
theirs in `apps/site/demos/data/` and load them with `loadScene(json, options)`; a test there checks each file's
filled nodes still paint.

- **Write the current version.** A file at version 3 stores child poses in their container's frame; one at
  version 1 or 2 is read as world poses.
- **Typed arrays and named numbers** need the codec's tags and a `decodeSnapshot` before the load. A file of plain
  JSON numbers needs neither.
- **`<SceneCanvas scene={json}>`** accepts a snapshot in place of a live scene and bakes it once, with
  `loadScene(json, { composition })` under its `composition` prop; later changes to the prop are ignored, and a
  new `key` forces a fresh canvas. It passes no `registry`, so such a file may name only the kit's keys. The prop
  takes `{ version: number; systemLayers; nodes }` so a JSON import fits without a cast. This needs React.

## Read from

`packages/core/src/core/scene/`: `serialization.ts`, `serializedTypes.ts`, `snapshotShape.ts`,
`snapshotShapeError.ts`, `worldSave.ts`, `sceneRegistry.ts`, `kitRegistry.ts`, `sceneState.ts`,
`historyForm.ts`, `statedFields.ts`, `nodeFnFields.ts`, `docValues.ts`, `rigidFoldable.ts`, `outputGrid.ts`,
`sceneSelection.ts`, `poseOverrideTypes.ts`, `scrollOffsets.ts`, `unionOfChildren.ts`, `scene.ts`
(`loadScene`, `loadState`, `sceneSessions`), and `types.ts` (`toJSON`, `loadState`);
`packages/core/src/core/persistence/codec.ts` and `sceneDocument.ts`; `packages/geom/src/typedArrayJson.ts`;
`packages/core/src/core/pages/pageRunLayout.ts` and `pageClip.ts`;
`packages/core/src/canvas/SceneCanvas/SceneCanvas/sceneProps.ts` and `useBakedScene.ts`;
`apps/site/demos/SceneDemo.tsx` and `apps/site/demos/__tests__/sceneDocuments.test.ts`; and
`packages/core/src/barrel/scene.ts`, `barrel/persistence.ts`, `import-shims/engine.ts`, `import-shims/json.ts`,
and `package.json` for the exports (2026-12-12).

Not yet covered here, and still to be read from the source: how the render worker mirrors a scene through
snapshots (`canvas/renderWorker/worker/sceneMirror.ts`), the shared, uncopied snapshot kit code diffs by identity
(`registerSharedJSON` in `core/scene/store/owned.ts`), and how a clipboard item, itself a saved node, is checked and
read (`nodeShapeFault`).
