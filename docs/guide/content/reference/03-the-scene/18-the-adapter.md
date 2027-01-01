---
packages: [core]
---

# 3.18 The adapter

An adapter is the object the interaction layer reads a scene through and writes it back through: an op's
`apply` takes one, and picking, reordering, insert, and paste each ask one for a narrow set of methods.
`<SceneCanvas>` builds an adapter over its scene, so most apps never hold one. An app writes an adapter by
hand only to put the kit's ops and animation over a store the kit does not own.

The adapter contracts are types exported from the root of `@weasel-js/core` and from `@weasel-js/core/engine`.
`sceneToAdapter`, `applyOpsTo`, `dispatchApplyBatch`, and `createWrittenPoseTarget` are on the root and need no
React; `useSceneAdapter` is a hook.

The scene the adapter fronts is [§3.1](01-a-scene.md). Ops and `applyBatch` are
[§3.12](12-changing-a-scene.md). Local and world poses are
[§3.5](05-poses-and-frames.md), and pose descriptors are [§3.6](06-pose-descriptors.md). Deps,
which carry everything else an action needs, are [§5.4](../05-input/04-deps-dependencies.md). The guide
teaches the adapter in [Chapter 10](../../10-deps-and-the-adapter.md).

## Conventions every slice shares

- **Ids are strings.** A slice's node type is `TNode extends { id: string }`.
- **`getPose` and `setPose` are local:** relative to the node's direct parent, or world for a root.
  `getWorldPose`, where an adapter has it, is the composed reading.
- **Array order is z-order.** `getChildren(parentId)` answers bottom first: index 0 is the bottom of the
  stack and the last index is the top. `null` names the root siblings, and a node with no children answers
  `[]`. Painting walks the list forward and hit-testing walks it in reverse.
- **A list with no nesting is a tree whose nodes are all roots:** `getParent` answers `null` and
  `getChildren(null)` answers every id.

## Slices

Each contract names what one reader asks of an adapter. A function that takes an adapter is typed by the
slice it uses, so a hand-written adapter implements only the slices its features read.

| Slice | Read by | Required | Optional |
|---|---|---|---|
| `MoveAdapter<TNode, TPose>` | Move, and the ops that write poses and parents | `getNode`, `getNodes`, `getPose`, `setPose`, `getParent`, `getChildren` | `setParent`, `applyOps`, `previewPoses`, `poseTarget`, `getLayout`, `getZIndex`, `compareZ` |
| `InsertAdapter<TNode>` | Insert, and editing's `useClipboardOps` | `getNode`, `getParent`, `getChildren`, `insertNode`, `getSelection`, `setSelection` | `commitInsert`, `commitPaste`, `snapshotSelection`, `getPasteOffset`, `pasteRunOwner`, `applyOps` |
| `AreaSelectAdapter` | Area selection over a bare adapter | None | `hitTestArea`, `getSelection`, `setSelection`, `applyOps` |
| `LassoSelectAdapter` | Lasso selection; extends `AreaSelectAdapter` | None | `hitTestLasso` |
| `OrderedAdapter` | The reorder ops | `getParent`, `getChildren`, `setChildOrder` | `getNode` for layered ordering |
| `LayerEnumerableAdapter<TLayer>` | The scene slot, and a pick reading parallax planes | None | `getLayers`, `subscribeLayers` |

### `MoveAdapter`

| Member | Meaning |
|---|---|
| `setParent(id, parentId)` | Used only by reparent ops. An adapter that never reparents omits it. |
| `applyOps(ops, label)` | The commit point of a gesture. Omitted, ops are applied against the adapter one by one; an adapter with a history of its own takes them here as one entry. |
| `previewPoses(poses)` | Shows each node at its pose without writing the document, so nothing is recorded. A `null` pose withdraws that node's preview. A behavior that keeps moving nodes after a gesture ends writes it each frame. |
| `poseTarget(id, descriptor?)` | The animation target of the node's pose, the same one on every call, so everything animating the node adds. `tweenPose`, `springPose`, and `momentum` move the target where there is one, and write `setPose` each frame where there is none or it answers `undefined`. |
| `getLayout(containerId)` | The container's layout strategy ([§3.9](09-layout.md)), or `null` for absolute positioning. With it, a move computes drop targets, sibling reflow, and the commit batch through the layout. |
| `getZIndex(id)`, `compareZ(a, b)` | Paint depth, read by `topmostOf` to choose between two hits when it is handed them. The select tool and the canvas's pick do not hand them: their hit lists come back to front in the view's paint order, which decides. |

### `InsertAdapter`

The kit knows nothing about what a node is made of. It asks the adapter to make nodes from a drag or a paste
and wraps each in an insert op.

| Member | Meaning |
|---|---|
| `insertNode(node, index?, fnKeys?, parentId?)` | What an insert op writes through. `index` is the node's place among its siblings. A delete op captures it and its inverse passes it back, so an implementation that drops it restores an undone delete at the top. Omit it only for an unordered store. `fnKeys` identifies registered functions to restore. When supplied, `parentId` is the tree destination, including `null` for the root list. |
| `insertNodes(entries, siblingIndex, fnKeys)` | Optional atomic insert for a captured branch. Read each entry’s sibling index and function keys by ID as it is placed. Check the layer and parent locks already in place before the edit. |
| `commitInsert(bounds)` | Makes a node from a drag's bounds, or answers `null` to abort. |
| `snapshotSelection(ids)` | The selection as a `ClipboardSnapshot`. Needed for copy, cut, and clone. |
| `commitPaste(clipboard, offset, ctx?)` | Makes the pasted nodes, in order. `clipboard` is the copy as it was taken; `offset` is the steps the run of pastes of it has taken, and `ctx.dropPoint`, when present, where it lands instead. |
| `getPasteOffset(clipboard)` | One step of a run of pastes: the nth paste of a copy is shifted by n of them. |
| `pasteRunOwner` | What the run of pastes is held by: adapters answering the same object step on from each other's pastes. A scene adapter answers its scene. Absent, the adapter holds its own. |

A `ClipboardSnapshot` is `{ items: unknown[] }`; the kit never looks inside. `PasteCtx` carries an optional
`dropPoint` and `onOmit`, called once per copied node the paste leaves out with a `PasteOmission`:

| `PasteOmission.reason` | Meaning |
|---|---|
| `'dependency-not-copied'` | The node derives from the nodes in `missing`, which were not copied with it. |
| `'derivation-not-registered'` | The node derives through a function that did not survive the clipboard and is not in the scene's registry. |
| `'container-not-pasted'` | Its container was left out. |

### Selecting by area

| Member | Meaning |
|---|---|
| `hitTestArea(rect, view?)` | Ids of nodes meeting the world rect, as the view the rect was drawn in paints them. |
| `hitTestLasso(polygon, mode, view?)` | The same against a closed polygon. Vertex order may run either way, and the closing edge is implicit. |
| `applyOps(ops, label?)` | Applies ops with no checkpoint and no history entry. |

| `LassoHitMode` | A node is hit when |
|---|---|
| `'centers'` | The center of its visual bounds is inside the polygon. |
| `'intersect'` | Its outline meets the polygon anywhere. |
| `'enclosed'` | Its whole outline is inside the polygon. |

The outline is the drawn silhouette, rotation included. `view` is a `PickingView`: `get()` answers the camera
the region was drawn under, so a node on a parallax layer is tested where that camera paints it;
`layerIsPainted(layer)` says whether that view paints a layer at all; `layerRanks()` says where in its order it paints each; and `viewId` names the asking view, or
`null` for the surface's own camera.

The select tool's marquee does not read these methods. The area select action reads the `areaSelect` dep,
which the canvas builds from the scene and the selection, so implementing them neither turns the marquee on
nor changes what it picks.

### Order and layers

`OrderedAdapter.getParent(id)` supplies the child list to reorder. Flat stores return `null`. If `getNode` supplies a
layer, reorder works within that layer.

`OrderedAdapter.setChildOrder(parentId, ids)` rewrites the order of a parent's children. Its `ids` must be the
existing children: it reorders and never adds or removes.

`getLayers()` answers `{ id, visible, parallax? }` per layer. `subscribeLayers(listener)` calls the listener
when that list may have changed; a canvas reads the list at mount and on each call, so an adapter whose list
never changes leaves it out.

## The adapter over a scene

```ts
function sceneToAdapter<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  options?: SceneToAdapterOptions<TData, TLayer, TPose>,
): SceneCanvasAdapter<TData, TLayer, TPose>;
```

`SceneCanvasAdapter` is every slice above in one type. Most members a slice leaves optional are always
present on it (`getParent`, `getLayers`, `insertNode`, the selection); `composePose`, `childFrame`, and
`pickIdOf` stay optional, present only when the scene's composition or picking supplies them. Reads go straight to the scene, and writes are ops applied through its history, so anything done
through the adapter can be undone.

| `SceneToAdapterOptions` | Default | Meaning |
|---|---|---|
| `selection` | The scene's own selection | Where `getSelection` and `setSelection` read and write: the result of `useSelection()`, or its `adapterMethods`. |
| `poseDescriptor` | `AUTO_POSE_DESCRIPTOR` | How the adapter reads and rewrites poses. |
| `commitInsert` | None | `(bounds) => { pose, data, id? } | null`. The adapter has `commitInsert` only when this is given. |
| `insertLayer` | `'default'` | The layer an inserted node is put on. |
| `pasteInto` | None | `() => string | null`: the container a paste lands in, read at each paste. |
| `canDropInto` | None | A function answering the `canDropInto` dep, read at each paste. |

What it answers, where that is not what the document holds:

- **`getNodes()` is what is shown:** the nodes in render order, less the hidden ones.
- **`getPose(id)` is the effective pose,** which reads through overrides
  ([§3.15](15-overrides.md)). It throws for an id the scene does not hold.
- **`getWorldPose(id)`** folds in every ancestor's frame, and equals `getPose` when the scene's composition
  does not compose. `worldOfStored(id, stored)` is where the node would be drawn if it stored `stored`.
- **`applyOps(ops, label)` with a label is `scene.applyBatch`,** one undo entry. Without a label the ops are
  applied one by one, and each is recorded as a bare scene call is; wrap the call in `untracked` to record
  nothing.
- **`hitTestArea` and `hitTestLasso` answer groups as well as marks.**
- **`commitInsert` makes a node and does not add it.** It returns a mark on `insertLayer` with a minted id
  when the factory names none; the insert op's `insertNode` is the one path into the scene.
- **`getPasteOffset` is constant:** 12 world units on each axis. The paste recipe sums one step per paste of a
  copy, so repeated pastes step one offset further.
- **`poseTarget`** is the scene's own target for the node, under the adapter's descriptor when the caller
  passes none.

Beyond the slices it carries the writes each kit op applies through (`removeNode`, `removeNodes(ids, keep?)`, `setData`, `setLayout`,
`setLayer`, `setDependsOn`, `setHidden`, `setLocked`), `getRemovalClosure(ids, keep?)`, `getFnKeys(ids)`, `definesFrame(id)`,
`incarnation(id)` (the scene's own), and `pickIdOf(id)`. `composePose` is present only when the composition composes, and `childFrame` only when it
can scroll; the render walk checks for each.

### The hook { .react }

```ts
function useSceneAdapter<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  options?: SceneToAdapterOptions<TData, TLayer, TPose>,
): SceneCanvasAdapter<TData, TLayer, TPose>;
```

`sceneToAdapter`, memoized on the scene and on every option. The adapter keeps its identity across renders
until one of them changes, so pass options that are stable.

`<SceneCanvas>` calls it with its own selection's `adapterMethods`, its pose descriptor, and its dep
registry's `insertInto` and `canDropInto` deps. Code outside a canvas that needs an adapter for the same scene
calls the hook itself.

## Writing one by hand

For a store the kit does not own (an array in React state, a plain record), implement the slices the
features in use read, to the conventions above.

| Helper | Meaning |
|---|---|
| `applyOpsTo(adapter, ops, label?)` | Applies each op in order against `adapter`. It ignores `label`. |
| `dispatchApplyBatch(adapter, ops, label?)` | Calls `adapter.applyOps` when the adapter has one, else `applyOpsTo`. |

An adapter that wants undo supplies its own `applyOps` and records the batch there. A history from
`createHistory(adapter)` ([§3.13](13-history-on-a-scene.md#op-factories)) passes the adapter to each op's
`apply`.

### Animating a hand-written store

```ts
function createWrittenPoseTarget<TPose>(opts: WrittenPoseTargetOptions<TPose>): Target<TPose> | null;
```

A target over a pose whose store holds one value and has no overrides to show a moving pose through. Return
it from the adapter's `poseTarget`.

| `WrittenPoseTargetOptions` | Meaning |
|---|---|
| `read()` | The pose the store holds for the node, or `undefined` once the node is gone. |
| `write(pose)` | Writes the node's pose to the store. |
| `descriptor` | Supplies the pose's axes. |
| `onRest()` | Called each time the node comes to rest after moving. |

- While the node moves, the target keeps the committed pose itself and writes the store the pose on screen
  each frame. At rest the store holds the committed pose again.
- A node deleted from the store mid-flight is not written back.
- Something else writing the store mid-flight is not seen, and the next frame writes over it.
- It answers `null` for a node the store does not hold, and for a pose with no axes.

## Deps, not adapters

An adapter carries the document's reads and writes. What an action needs beyond them comes through deps
([§5.4](../05-input/04-deps-dependencies.md)), and three on this page show the line: the marquee reads the
`areaSelect` dep and not `hitTestArea`, a paste's landing container comes from the `insertInto` dep, and what
a container accepts from the `canDropInto` dep.

## Read from

`packages/core/src/core/adapters/types.ts`, `packages/core/src/canvas/sceneAdapter/sceneAdapter.ts`,
`packages/core/src/canvas/sceneAdapter/useSceneAdapter.ts`, `packages/core/src/canvas/SceneCanvas/useScenePicking.ts` (the
canvas's call), `packages/core/src/core/applyOps.ts`, `packages/core/src/core/scene/store/sceneMutators.ts` (its
header and interface), `packages/core/src/animation/writtenPoseTarget.ts`, and
`packages/core/src/barrel/scene.ts` and `canvas.ts` for the exports (2026-12-12).

Not yet covered here, and still to be read from the source: `SnapTarget`; the pose-only adapters
(`PoseAdapter`, `ViewPoseAdapter`, `scenePoseAdapter`, `sceneViewPoseAdapter`, `viewPoseAdapter`) and the
`<Canvas adapter>` prop that takes one; the commit adapter the default actions fall back to when an app
supplies no `applyOps` hook; and `PickAdapter` and `ComposingAdapter`.
