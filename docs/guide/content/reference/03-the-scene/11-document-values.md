---
packages: [core]
---

# 3.11 Document values

A **document value** is state that belongs to the document and is not a node: a diagram's theme, the
output grid, a setting that has to save with the file. A scene holds them as named JSON values beside the
tree, saves them in its snapshot, and undoes them with everything else.

This page also covers the **declared-field setters**: the scene methods that write the plain fields a node
declares for its children or for paging (`units`, `clip`, `lod`, `page`, `pageRun`). They are the other
family of small, uniform edits that are neither tree edits nor pose edits.

`scene.doc`, `replaceDoc`, `statedFields`, and the types are exported from the root of `@weasel-js/core` and
from `@weasel-js/core/engine`. None of it needs React.

State that belongs to one editing session and is not saved, such as a selection or a preview, is
[§3.17](17-editing-sessions.md). Preferences that belong to the app or the user and not to
a file are [§12.2](../12-settings/02-stores.md). The saved shape is
[§3.19](19-saving-and-loading.md); the guide teaches it in
[Chapter 11](../../11-saving-and-loading.md).

## `scene.doc`

```ts
interface SceneDoc {
  get<T = unknown>(key: string): T | undefined;
  set(key: string, value: unknown): void;
  keys(): readonly string[];
}
```

| Member | What it does |
|---|---|
| `get(key)` | The value under `key`, or `undefined` when the key is absent. The type parameter is a cast; nothing checks it. |
| `set(key, value)` | Sets the value as a scene edit. `undefined` removes the key. |
| `keys()` | The keys the document holds, as a fresh array. |

- **A `set` is a scene edit.** It is one undo step, joins an enclosing `batch`, is left out of history inside
  `untracked`, and is heard by `subscribe` ([§3.12](12-changing-a-scene.md)).
- **A value deep-equal to the current one records nothing.**
- **Values are JSON.** They are written into the snapshot as they are, so a function, a class instance, or
  a cycle does not survive a save.
- **A value is the scene's once set.** The scene and its history keep it by reference. A development build
  deep-freezes its plain objects and arrays, so a write into one throws; change a value by setting a new one.
- **Keys are namespaced by their owner:** `diagram:theme`, not `theme`.
- **Document values are not locked.** No node or layer lock refuses a `set`.

### Starting values, saving, and loading

| Where | What happens to the values |
|---|---|
| `createScene({ doc })`, `useScene({ doc })` | The scene starts with a copy of them, outside history. |
| `scene.toJSON()` | Writes a copy under `doc`, and omits `doc` when the document holds none. The type is `SerializedDoc`, a readonly record. |
| `scene.loadState(json)` | Replaces every value with a copy of the snapshot's, outside history, as it replaces the nodes and layers. |
| `replaceDoc(scene, next)` | Makes the scene's values `next`'s as edits: each key `next` holds is set, and every other key is cleared. It records one edit per changed key, so call it inside a `batch`. |

### Keys the kit's packages use

| Key | Constant | Owner | Holds |
|---|---|---|---|
| `kit:outputGrid` | `OUTPUT_GRID_KEY` | core | The output grid that `quantize` rounds to ([§3.12](12-changing-a-scene.md)). Read it with `outputGridOf(scene)`. Absent, nothing quantizes. |
| `core:pages` | `PAGES_DOC_KEY` | core | Pages as an earlier version stored them. `adoptLegacyPages(scene)` moves them into the tree and clears the key ([§3.10](10-pages.md)). |
| `diagram:theme` | `DIAGRAM_THEME_KEY` | `@weasel-js/diagram` | The diagram's theme. |
| `diagram:type` | `DIAGRAM_TYPE_DOC_KEY` | `@weasel-js/diagram` | The diagram's type. |
| `diagram:hops` | `HOPS_DOC_KEY` | `@weasel-js/diagram` | Line hops and their size; absent, hops are off. |
| `labkit:content` | | `@weasel-js/labkit` | The size of the content a lab's annotations were drawn over. |

An app's own keys take the app's own prefix.

## Declared-field setters

A node can state plain fields that say what it does for its children, or that make it part of paging. Each
has a scene method that writes it as one undo step.

| Method | Field | Value | Owned by |
|---|---|---|---|
| `setUnits(id, units)` | `units` | A `UnitScope`: the units the container's children are measured in. | [§3.8](08-what-a-container-does-for-its-children.md) |
| `setClip(id, clip)` | `clip` | A `NodeClip`: the clip the node draws its children in. | [§3.8](08-what-a-container-does-for-its-children.md) |
| `setLod(id, lod)` | `lod` | A `NodeLod`: the rungs the node draws at each size on screen. | [§3.8](08-what-a-container-does-for-its-children.md) |
| `setPage(id, page)` | `page` | A `PageInfo`: makes the node a page, with a name and meta. | [§3.10](10-pages.md) |
| `setPageRun(id, pageRun)` | `pageRun` | A `PageRunInfo`: makes a root the page run. | [§3.10](10-pages.md) |

All five follow the same rules:

- **`null` clears the field.** A field is stored only while declared, so a snapshot of a node that declares
  none carries none.
- **Each throws on an id the scene does not hold, and on a locked node**
  ([§3.12](12-changing-a-scene.md)).
- **A value equal to the one held records nothing.**
- **The value is the scene's once set,** kept by reference and frozen in development, as a pose is.
- **`setPage` and `setPageRun` are the writes under the page edits.** Add, remove, move, and resize a page
  through the page API, which keeps the run laid out.

The interface is `SceneDeclaredFieldSetters`, one of the interfaces `Scene` extends.

### `statedFields`

```ts
function statedFields(
  n: StatedNodeFields & { kind?: string },
  copy?: <T>(value: T) => T,
): StatedNodeFields;
```

The plain optional fields of a node or an `AddNodeSpec`, as a spread for `scene.add`: what a copy of a node
carries over besides its kind, layer, pose, data, and functions.

| `StatedNodeFields` | Stated in the result when |
|---|---|
| `pickable` | It is `false`. |
| `hidden`, `locked`, `consumesChildren` | It is `true`. |
| `units`, `clip`, `page`, `pageRun`, `lod` | It is defined. |

A flag appears only when it is off its default, so an unstated one keeps the scene's default. `copy` is
applied to each object-valued field; the default hands the same object back, and a caller that wants a copy
it owns passes one.

## Read from

`packages/core/src/core/scene/`: `docValues.ts`, `declaredFieldSetters.ts`, `statedFields.ts`, `owned.ts`,
`outputGrid.ts` (the key and `outputGridOf`), `useSceneOptions.ts`, `serializedTypes.ts`, and `scene.ts`
(`loadState`); `packages/core/src/core/pages/pageNodes.ts` and `legacyPages.ts` for `PAGES_DOC_KEY`; the key
constants in `packages/diagram/diagram/src/theme/types.ts`, `diagramTypes/types.ts`, and `hops/types.ts`, and
`packages/labkit/src/annotations/markModel/markContent.ts`; and `packages/core/src/barrel/scene.ts` and
`import-shims/engine.ts` for the exports (2026-12-12).
