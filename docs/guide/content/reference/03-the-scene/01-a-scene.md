---
packages: [core]
---

# 3.1 A scene

A **scene** is the document every canvas, action, and exporter reads: a tree of nodes, the layers they are
tagged to, the document's keyed values, and one undo history over all three. It is logical, not visual. It
says what exists and where, and nothing about how it is painted.

Everything here is `@weasel-js/core`'s. `@weasel-js/core/engine` is the entry that leaves out the 2D drawing
stack, for a host of any dimension.

| Name | `@weasel-js/core` | `@weasel-js/core/engine` | Needs React |
|---|---|---|---|
| `createScene` | Yes | Yes | No |
| `useScene` | Yes | No | Yes: it is a hook |
| The types `Scene`, `AnyScene`, `SceneOptions`, `UseSceneOptions`, `UseSceneTrivialOptions`, `DefaultLayer`, `QuantizeRule` | Yes | Yes | No |

`createScene` and every member of a `Scene` run without React: in tests, in headless rendering, or wherever a
scene must outlive a component. `useScene` is the one React piece on this page. The package lists React 18 or
later as a peer dependency.

This page covers the type, making a scene, hearing that it changed, and reading it. What a node is belongs to
[§3.2](02-nodes.md), the tree to [§3.3](03-the-tree.md), layers to
[§3.4](04-scene-layers.md), poses to [§3.5](05-poses-and-frames.md), edits to
[§3.12](12-changing-a-scene.md), and saving to
[§3.19](19-saving-and-loading.md). [The rest of a `Scene`](#the-rest-of-a-scene) maps every
other member to its section. A canvas that draws a scene is [§4.3](../04-drawing/03-canvases.md). The guide
teaches this in [Chapter 2](../../02-a-scene-and-a-canvas.md).

## `Scene<TData, TLayer, TPose>`

```ts
interface Scene<TData, TLayer extends string, TPose = RectPose> { … }
```

| Parameter | What it is |
|---|---|
| `TData` | The app's payload on each node. Its shape is the app's. |
| `TLayer` | The union of layer names. |
| `TPose` | The pose shape. The default, `RectPose`, is `{ x, y, width, height, rotation?, transform? }`, with `rotation` in radians about the center of the unrotated box. |

`AnyScene` is `Scene<unknown, string, unknown>`, and `AnyNode` is the node of one: what a reader that inspects
none of the three takes.

- **Reads are live, readonly views.** A node object that `get` returns, like `roots`, `layers`, and
  `childrenOf`, shows every later edit, and stops being the node once it leaves the scene. Hold ids across
  mutations, not node objects, and copy what has to stay as it was. `incarnation(id)` tells a node from a
  later one that reuses its id.
- **A value handed to the scene is the scene's from then on.** The node and the undo history keep a pose or
  a `data` value by reference, and it changes only by being replaced through another edit. A development
  build deep-freezes its plain objects and arrays, so a write into one throws. Typed arrays and class
  instances are not frozen and are held to the same rule unchecked. A production build freezes nothing.
- **Edits are undoable.** Each mutating method on nodes, layers, and document values records one undo step,
  unless it runs inside `batch` or `untracked` ([§3.12](12-changing-a-scene.md)).

## Making one

```ts
createScene<TItem extends { id: string }>(options: UseSceneTrivialOptions<TItem>): Scene<TItem, DefaultLayer, TItem>;
createScene<TData, TLayer extends string, TPose = RectPose>(
  options: UseSceneOptions<TData, TLayer, TPose>,
): Scene<TData, TLayer, TPose>;
```

`useScene` has the same two overloads. An options object that has `items` and no `systemLayers` takes the
first, the [flat form](#a-flat-list-is-a-scene). Every other object takes the second, the full form, and an
`items` beside `systemLayers` is ignored.

`UseSceneOptions` is `SceneOptions` with `composition` required when `TPose` does not extend `RectPose`: a
scene of any other pose has no default composition to fall back on in its type. `loadScene(json, options)`
builds a scene from a snapshot and takes the same `registry`, `opRegistry`, `historyLimit`,
`coalesceWindowMs`, `generateId`, `ops`, `composition`, `layoutFrame`, and `quantize`
([§3.19](19-saving-and-loading.md)).

### Options

| Option | Default | Meaning |
|---|---|---|
| `systemLayers` | Required | The layers the scene starts with, bottom first, each a `SystemLayerSpec`: `{ id, visible?, locked?, parallax?, annotation? }`. `visible` defaults to `true` and `locked` to `false` ([§3.4](04-scene-layers.md)). |
| `initial` | None | The nodes the scene starts with, as `AddNodeSpec`s. See [Initial nodes](#initial-nodes). |
| `pages` | None | The pages the scene starts with, an `InitialPages`: a page run added ahead of `initial`. See [Pages](10-pages.md). |
| `doc` | None | The document values the scene starts with, copied in and outside history. Read and written afterward through `scene.doc` ([§3.11](11-document-values.md)). |
| `composition` | `RIGID_POSE_COMPOSITION` | A `PoseComposition`: how a child's pose folds into its container's frame. The default reads `x`, `y`, `width`, `height`, `rotation`, and `transform`. Under `IDENTITY_POSE_COMPOSITION` every pose is world and a container never carries its children ([§3.5](05-poses-and-frames.md)). The scene carries it as `scene.composition`. |
| `registry` | `{}` | A `SceneRegistry`: string keys for the functions a node can carry (`clipFromPose`, `copiesFromPose`, `derivePath`, `derivePose`, `layout`), and `upgrades` for saved nodes. Needed only to save or load a scene that uses function fields ([§3.19](19-saving-and-loading.md)). The kit's own entries are merged under it and yours wins a key collision; `scene.registry` is the merged one. |
| `ops` | None | The app's own op kinds, keyed by kind. Each is a `RegisteredOp`, `{ apply, revert, coalesceKey? }`, registered as `scene.registerOp(kind, handler)` registers it, so a kind that starts with `kit:` or `revert:` throws ([§3.12](12-changing-a-scene.md)). |
| `opRegistry` | `defaultOpRegistry` | Where `restoreHistory` and `replay` find the factory of an op the scene does not own, such as one handed to `applyBatch`. The default is shared by every host that names none; pass one from `createOpRegistry` to keep another host's factories out ([§3.13](13-history-on-a-scene.md)). |
| `historyLimit` | Unbounded | The most entries the undo stack holds, passed to the [history engine](../02-foundations/04-history.md#a-history). |
| `coalesceWindowMs` | `0` | The window, in milliseconds, in which consecutive edits with matching coalesce keys merge into the previous undo entry: repeated `setPose` on one node, or repeated `applyBatch` calls whose ops carry matching keys. `0` makes every edit its own entry. Undoing a merged entry returns to the state before the first edit in it, and redo restores the latest. A `scene.batch` entry merges only through its own `coalesceKey` option ([§3.12](12-changing-a-scene.md#batches)). |
| `generateId` | The kit's generator | Mints the id of a node added without one. See [Ids](#ids). |
| `layoutFrame` | Reads the pose's `x`, `y`, `width`, `height` | A `LayoutFrame`: how a laid-out container is measured. `bounds?(pose)` answers its bounds from its world pose, and a pose without those fields is not laid out. `remap?(pose, from, to)` resizes it for a layout that grows its container, by default writing `to`'s fields over the pose ([§3.9](09-layout.md)). |
| `getActiveJournal` | None | A function returning the active `Journal` or `null`. While it returns one, every recorded edit lands in that journal, and undo and redo step it. The scene state changes as usual. `scene.setActiveJournalAccessor(fn)` installs or replaces it after construction ([§3.13](13-history-on-a-scene.md)). |
| `quantize` | None | A `QuantizeRule` that keeps nodes on an output grid. See [Quantizing](#quantizing). |
| `subscribe` | `true` | Whether the host component renders again on every scene change. Read by `useScene`; `createScene` ignores it. See [Subscribing](#subscribing). |

### Initial nodes

`initial` places nodes as the document the scene starts from. Each entry is what `scene.add` takes
([§3.2](02-nodes.md)): `kind`, `layer`, `pose`, and `data` are required, and `id`, `parent`,
`index`, and the declarations are optional.

- **Nothing is recorded.** The scene starts with an empty history, so `canUndo()` is `false`.
- **Parents come before children.** A `parent` names a node earlier in the list, which is the order
  `toJSON()` emits.
- **No lock refuses.** A node can be placed on a layer declared `locked`.
- **With a `quantize` rule and an output grid in `doc`,** the rule's `stored` runs over each entry before it
  is placed.

Construction throws when:

- the full form declares no layer, or two layers share an id;
- two nodes share an id, or a node names a `parent` that is not yet in the scene (`SceneMembershipError`);
- a node names a layer the scene does not have;
- a child's layer is below its parent's. A child on a higher layer than its parent is allowed.

### Ids

- **Which id a node gets.** An `id` on the spec wins, then the scene's `generateId`, then the kit's
  generator, which mints ids of the form `n<counter>-<random>`.
- **The scene never hands out an id it holds.** It wraps whichever generator is in use and passes over any
  id that names a node in the scene or in a restored history, so a generator that restarts with a reloaded
  document cannot repeat one. A generator that keeps returning taken ids throws after 1,000 repeats.
- **`scene.mintId()`** is that wrapped generator: the id `add` would give a spec with none, for code that
  has to name a node before it exists.

### Quantizing

```ts
interface QuantizeRule<TData, TPose> {
  stored?(
    node: { data: TData; pose: TPose },
    grid: OutputGrid,
    anchor?: ResizeAnchor,
  ): { pose?: TPose; data?: TData } | null;
  drawn?(node: { data: TData; pose: TPose }, grid: OutputGrid): TPose;
}
```

The rule does nothing until the document holds an output grid under `OUTPUT_GRID_KEY` (`'kit:outputGrid'`)
in `scene.doc`. The scene carries the rule as `scene.quantize`.

| Member | Answers | When the scene calls it |
|---|---|---|
| `stored` | The pose and data the document holds on the grid, or `null` when neither changes. It is handed the node's stored pose and, for a resize, the side the drag holds as `anchor` (absent, the top-left). | On every committed write, after every edit pass and in the same undo entry. Over every node when the grid changes. On a document the scene constructs or loads. On the live preview of a resize or a move, so the release commits the pose the preview showed. |
| `drawn` | Where the node is drawn, handed its world pose. | For drawing only. Hit-testing, selection handles, and every other reader keep the stored pose; the two differ by under half a dot. |

`stored` must be idempotent: run on its own output it returns `null`, or values equal to what it was given. A
development build checks this and warns. The pass over committed writes skips a locked node. Quantizing as a
step of an edit is [§3.12](12-changing-a-scene.md).

### The hook { .react }

`useScene(options)` builds the scene with `createScene` on the host component's first render and returns
that same scene on every render after.

- **Options are read once.** A later render's options, `items` and `initial` included, change nothing. To
  change what the scene holds, edit it, or replace its state with `scene.loadState`. The exception is
  `subscribe`, which is read on every render.
- **The host renders again on every scene change**, undo, redo, and a change of selection included. The hook
  passes `scene.subscribe` and `scene.getVersion` to `useSyncExternalStore`.
- **`useScene({ …, subscribe: false })` turns that off.** The hook still returns the scene, and the scene
  never causes a render. It is for a scene read by a frame loop, such as a game loop or a simulation, where
  nothing in the host's DOM derives from it.

## A flat list is a scene

`createScene({ items })` and `useScene({ items })` build a scene from a list of objects that each have a string
`id`, with no layers to declare and no nesting.

| `UseSceneTrivialOptions` | Default | Meaning |
|---|---|---|
| `items` | Required | The objects, `readonly TItem[]` with `TItem extends { id: string }`. |
| `historyLimit` | Unbounded | As in the full form. |
| `generateId` | The kit's generator | As in the full form. |
| `subscribe` | `true` | As in the full form: `useScene` only. |

The result is a `Scene<TItem, DefaultLayer, TItem>`:

- **One system layer, named `'default'`.** `DefaultLayer` is its type.
- **Each item is a root mark on that layer**, with `item.id` as its id.
- **`pose` and `data` both start as the item itself**, the same object, so each item is the scene's from then
  on and is frozen in a development build. The two are written separately afterward: `setPose` replaces
  `pose` and leaves `data` as the item the node was built from.
- **The composition is `IDENTITY_POSE_COMPOSITION`.** Every pose is world.
- **No other option is read.** `ops`, `registry`, `doc`, `coalesceWindowMs`, and the rest need the full form,
  which is the same call with `systemLayers` added.

## Subscribing

| Member | Signature | What it answers |
|---|---|---|
| `subscribe` | `(listener: () => void) => () => void` | Calls `listener` on every change, a change of selection included. Returns the unsubscribe. |
| `getVersion` | `() => number` | A number that only increases. It is `1` on a scene no write has touched, and never `0`, which a canvas reports for nothing painted yet. It is the snapshot `useSyncExternalStore` takes. |
| `getContentVersion` | `() => number` | `getVersion` less the changes that only moved the selection: it does not move across a notice that changed nothing else. |

- **A listener is told nothing about the change.** `changesSince` names what was touched
  ([§3.14](14-the-change-feed.md)).
- **What counts as a change:** an edit to nodes, layers, or document values; an undo or a redo; `loadState`,
  which notifies exactly once; and a change of the scene's selection. A write to `scene.overrides` does not
  bump `getVersion` ([§3.15](15-overrides.md)).
- **`batch` and `untracked` notify once**, after the outermost one ends. The version still counts each write
  inside, so it can advance by more than one per notice. Compare versions for equality, not by difference.
- **Key a cache of content on `getContentVersion`.** It stays put while the user only selects.
- **`scene.history` has its own `subscribe` and `getVersion`.** They report the history engine's version, not
  the scene's.

What a second editing session's subscribers hear is [§3.17](17-editing-sessions.md).

## Reading

`SceneNode` is the public name of a node's type, `MarkNode` or `GroupNode`
([§3.2](02-nodes.md)).

| Member | Returns | What it answers |
|---|---|---|
| `nodes` | `ReadonlyMap<NodeId, SceneNode>` | Every node, by id. Live. |
| `roots` | `readonly NodeId[]` | The ids of the nodes with no parent, in sibling order. One list holds the roots of every layer. Live. |
| `get(id)` | A node, or `undefined` | The node `id` names, or `undefined` when it is not in the scene. |
| `childrenOf(id)` | `readonly NodeId[]` | `id`'s children in sibling order, the order `move` and `reorder` index. Empty for a childless node or an unknown id. Children on different layers paint layer by layer: read paint order from `renderOrder`. |
| `ancestorsOf(id)` | `readonly NodeId[]` | `id`'s parent, its parent's parent, and so on up to a root, nearest first. Empty for a root or an unknown id. |
| `renderOrder()` | `Iterable<NodeId>` | Every node id in paint order. |
| `renderOrderNodes()` | `readonly SceneNode[]` | The same sequence, as the nodes themselves. Prefer it wherever the ids would only be resolved back to nodes. |
| `nodesOnLayer(layer)` | `readonly SceneNode[]` | The nodes on one layer, in render order. Empty for an unknown layer id. |

Paint order:

- **Layers from the bottom, then the tree.** Within a layer the order is depth-first, a parent before its
  children, and children in child order. A child tagged to a higher layer than its parent is listed with
  that layer, so the whole sequence is not one walk of the tree.
- **It is structure only.** A hidden node, or a node on a hidden layer, is still in it. `isHidden(id)` and
  `isLocked(id)` answer those questions ([§3.2](02-nodes.md)).
- **The three render-order reads are cached snapshots.** They are computed once and kept until a structural
  edit; pose and data edits leave them alone. Repeat calls hand back the same array, which is not a live
  view and not yours to mutate. `nodes`, `roots`, and `childrenOf` are the live ones.
- **`renderOrderCompare(scene)`** returns a comparator over ids, `(a, b) => number`, negative when `a` paints
  below `b`. An id the scene does not hold sorts below every one it does. It reads the order the scene holds
  at each call, so one comparator stays correct across edits.

## The rest of a `Scene`

Every other member belongs to a later section.

| Members | Section |
|---|---|
| `incarnation`, `mintId`, `isHidden`, `isLocked`, `setHidden`, `setLocked`, `unlocked` | [§3.2 Nodes](02-nodes.md) |
| `add`, `remove`, `removeMany`, `removalClosure`, `move`, `reorder` | [§3.3 The tree](03-the-tree.md) |
| `layers`, `addLayer`, `removeLayer`, `renameLayer`, `moveLayer`, `setLayerVisible`, `setLayerLocked`, `setLayerParallax` | [§3.4 Scene layers](04-scene-layers.md) |
| `composition` | [§3.5 Poses and frames](05-poses-and-frames.md) |
| `setDependsOn` | [§3.7 Derived nodes](07-derived-nodes.md) |
| `setUnits`, `setClip`, `setLod`, `scroll` | [§3.8 What a container does for its children](08-what-a-container-does-for-its-children.md) |
| `layoutOf`, `setLayout`, `onReflow` | [§3.9 Layout](09-layout.md) |
| `setPage`, `setPageRun` | [§3.10 Pages](10-pages.md) |
| `doc` | [§3.11 Document values](11-document-values.md) |
| `update`, `setPose`, `setLayer`, `applyBatch`, `registerOp`, `registeredOps`, `recordOp`, `batch`, `untracked`, `addEditPass`, `setArrivalHandler`, `quantize` | [§3.12 Changing a scene](12-changing-a-scene.md) |
| `history`, `undo`, `redo`, `canUndo`, `canRedo`, `historyEntries`, `historyIndex`, `jumpToHistoryIndex`, `setActiveJournalAccessor`, `serializeHistory`, `restoreHistory`, `replay`, `opRegistry` | [§3.13 History on a scene](13-history-on-a-scene.md) |
| `changesSince`, `childrenVersion`, `onPoseWrite` | [§3.14 The change feed](14-the-change-feed.md) |
| `overrides` | [§3.15 Overrides](15-overrides.md) |
| `getSelection`, `setSelection`, `selectable` | [§3.16 Selection](16-selection.md) |
| `toJSON`, `loadState`, `registry` | [§3.19 Saving and loading](19-saving-and-loading.md) |

## Read from

`packages/core/src/core/scene/` (`scene.ts`, `useScene.ts`, `useSceneOptions.ts`, `trivialScene.ts`,
`types.ts`, `anyScene.ts`, `sceneChanges.ts`, `notifier.ts`, `recorder.ts`, `sceneRecording.ts`,
`sceneState.ts`, `treeReads.ts`, `treeEdits.ts`, `renderOrder.ts`, `renderRank.ts`, `layerTypes.ts`,
`layerStack.ts`, `layoutTypes.ts`, `kitRegistry.ts`, `sceneRegistry.ts`, `registeredOp.ts`, `docValues.ts`,
`outputGrid.ts`, `owned.ts`, `kitOps.ts`, and the tests `scene.construction.test.ts` and
`scene.subscribe.test.ts`), `packages/core/src/core/geometry/rectPose.ts`,
`packages/core/src/barrel/scene.ts` and `packages/core/src/import-shims/engine.ts` for the import paths, and
`packages/core/package.json` (2026-12-12).

Not yet covered here, and still to be read from the source: the `OutputGrid` shape and the helpers beside
`quantize` (`outputGridOf`, `quantizedShape`, `quantizeSize`), the `ContainerBounds` a `LayoutFrame` answers
with, and how a scene's members are divided among the interfaces `Scene` extends (`SceneChanges`,
`SceneDocValues`, `SceneLayerMembers`, and the others).
