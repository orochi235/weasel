---
packages: [core]
---

# 3.14 The change feed

`scene.subscribe` says that a scene changed. The **change feed** says what changed, so a reader that keeps
something derived from the scene, such as an index, a cache, or a mirror in another renderer, updates the
nodes a change reached and leaves the rest alone.

A scene has three feeds, each for a different reader:

| Feed | Model | Answers | For |
|---|---|---|---|
| `scene.changesSince(token)` | Pull, by token | The ids a change can have reached, widened to everything that reads them. | An index or cache over the scene. |
| `scene.onPoseWrite(listener)` | Push, per change | Each pose a change wrote, from what and why, and each node it removed. | Animating or mirroring edits. |
| `createPoseFeed(scene)` | Pull, by diff | Nodes added, removed, and changed as they are shown, previews included. | A renderer that holds one object per node. |

All of it is exported from the root of `@weasel-js/core` and from `@weasel-js/core/engine`, and none of it
needs React.

`subscribe`, `getVersion`, and `getContentVersion` are [§3.1](01-a-scene.md#subscribing). Edits and their
origins are [§3.12](12-changing-a-scene.md); previews are overrides
([§3.15](15-overrides.md)). The readers this feed exists for are in
[§4.12](../04-drawing/12-large-scenes.md). The guide uses the feed in
[Chapter 36](../../36-large-scenes.md).

## `changesSince(token)`

```ts
changesSince(token?: number): SceneTouches;

interface SceneTouches {
  readonly token: number;
  readonly ids: ReadonlySet<NodeId> | 'unknown';
  readonly parents: ReadonlySet<NodeId | null>;
  readonly structural: boolean;
}
```

A reader keeps the token of its last read and passes it to the next.

| Field | Meaning | Under `'unknown'` |
|---|---|---|
| `token` | What to pass next time. | Still valid: start over from the whole scene, then continue from it. |
| `ids` | Every node whose paint, pose, or box can have changed. | `'unknown'` |
| `parents` | Containers whose child list changed, with `null` standing for the roots. | Empty |
| `structural` | Whether render order can have moved: a child list changed, or a node moved to another layer. | `true` |

- **`ids` is a superset.** It holds the nodes an op named, every node that derives from one, every
  descendant of one, and each container above one that hugs its children. A node in `ids` may be unchanged.
- **Ids no longer in the scene are among them.** A removed node is reported by its id; ask `scene.get(id)`
  to tell a removal from a change.
- **Previews and scroll are included.** A node whose pose override or scroll offset was set, changed, or
  cleared since the token is in `ids`, though no edit ran.
- **Calling it without a token answers `'unknown'`,** which is how a reader starts.

### `childrenVersion(parent)`

`scene.childrenVersion(parent)` narrows the feed to one container's children, for a reader that makes one answer
from many of them. It is a number, with `null` standing for the roots.

- **Two equal answers mean every child reads as it did.** It moves when a child is added, removed, reordered, or
  moved in or out; when a child is edited, previewed, or scrolled; and when something a child derives from changes.
- **It can move with nothing changed.** Whatever makes `changesSince` answer `'unknown'` moves every container's.
- **Moving the container leaves it alone,** unless a child derives from other nodes, which it reads in the
  container's frame.
- **A write pays nothing for it.** A read catches up with the changes since the last one.

A level-of-detail rung's `keeps` is handed its node's as `childrenVersion`
([§4.6](../04-drawing/06-painters.md)).

### When the answer is `'unknown'`

`'unknown'` means "rebuild from the whole scene." It is the answer when:

| Cause | Why the feed cannot name the change |
|---|---|
| No token was passed, or the token is from before the journal's reach. | The journal keeps 4096 entries. A reader further behind starts over. |
| An op that is not a `kit:` op ran. | An app's registered op says nothing of what it reaches. |
| A layer was hidden, shown, locked, unlocked, moved, renamed, added, or removed, or its parallax changed. | The change reaches every node on the layer, or the layer stack a reader holds. |
| `scene.loadState` ran. | Every id is a new node afterward. |
| Something outside the nodes changed: a font landed that a derivation had read while it loaded, or the owner of ambient state dropped the node memo. | Nothing in the scene names what depends on it. |

### What each edit notes

| Edit | Noted |
|---|---|
| Add | The node; its parent's child list. |
| Remove | Each removed node; each parent a removal's root left. |
| Move or reparent | The node; the child lists of the parent it left and the parent it joined. |
| `setLayer` | The node, and that render order moved. |
| A pose, data, flag, or declared field of one node | The node. |

The notes go to the **touch journal**, a ring of entries read back by token. Each entry is an id and how it
was touched: its content, its child list, or render order. The journal is internal to the scene. The
widening to descendants, dependents, and hugging containers happens when a reader asks, not when the edit
runs, so an edit pays for one entry and a scene nobody reads pays nothing more.

## `onPoseWrite(listener)`

```ts
onPoseWrite(
  listener: (writes: readonly PoseWrite<TPose>[], removed: readonly PoseRemoval<TPose, TNode>[]) => void,
): () => void;
```

Called once per change, before the scene's own subscribers hear of it, with every node whose pose the change
wrote or that it added, and every node it removed. It returns the unsubscribe.

```ts
interface PoseWrite<TPose> {
  id: NodeId;
  from: TPose | undefined;
  to: TPose;
  origin: PoseWriteOrigin;
  label?: string;
}
```

| Field | Meaning |
|---|---|
| `from` | The pose before the change. `undefined` for a node the change added. |
| `to` | The pose the change left, in the node's stored frame: local to its parent. |
| `origin` | Where the write came from (below). |
| `label` | The edit's label for `'call'` and `'ops'`: `'setPose'`, a batch's label, an action's `'Move'`. `undefined` for the other origins. |

| `PoseWriteOrigin` | The write came from |
|---|---|
| `'call'` | A scene method called directly, alone or inside `scene.batch`. |
| `'ops'` | Ops applied as one edit through `applyBatch` or `history.apply`, which is how actions commit. |
| `'undo'`, `'redo'` | A history step, a jump through the history included. |
| `'layout'` | A container's layout arranging what a live edit changed. |
| `'untracked'` | A write inside `scene.untracked`, such as an animation committing its destination. |

A removal is reported at its root, with its descendants beneath it:

| `PoseRemoval` field | Meaning |
|---|---|
| `id`, `parent` | The removed node and the parent it left, which may still be in the scene. |
| `node` | The node as it stood before the change removed it. |
| `pose` | Where it was shown, override included, in its stored frame. |
| `scroll` | How far its content was scrolled as it went, when it was. The scene forgets the offset once the node is gone. |
| `data` | The data an override showed it with, where one did. `node` holds the stored data. |
| `alpha` | The opacity an override showed it at, where one did. |
| `children` | The descendants it took along, each a `RemovedNode` of the same shape without `id`, `parent`, `origin`, and `label`. |
| `origin`, `label` | As on a write. |

- **The report is net.** A node written several times in one change is reported once, from its first pose to
  its last. A node written back to the pose it had is left out, and so is one the change both added and
  removed.
- **An undone add is a removal,** and an undone removal is a write with `from: undefined`.
- **It is not called for `loadState` or for the scene's initial nodes.**
- **`onReflow(listener)`** is the narrower report beside it: the poses each live edit's layout pass wrote,
  as `LayoutMove` records of `{ id, from, to }`, and never for an undo or redo
  ([§3.9](09-layout.md)).

## `createPoseFeed(scene)`

```ts
function createPoseFeed<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
): PoseFeed<TData, TLayer, TPose>;

interface PoseFeed<TData, TLayer extends string, TPose> {
  subscribe(fn: () => void): () => void;
  read(): FeedDelta<TData, TLayer, TPose>;
}
```

A pull feed for a host that keeps one object per node, such as a 3D renderer. `subscribe` says something
moved; `read` says what, relative to the previous read.

| `FeedDelta` | Holds |
|---|---|
| `added` | `FeedNode` records of `{ node, pose }` for nodes new since the last read. |
| `removed` | The ids of nodes gone since the last read. |
| `changed` | `FeedNode` records for nodes that moved (below). |
| `reset` | `true` means discard the object map and rebuild: every node is in `added`. |

- **`pose` is the pose to draw at:** the committed pose under any override. `node.pose` beside it is still the
  committed pose, so a host has both.
- **The first `read()` is a reset.**
- **A node is `changed` when** its effective pose moved by value or by reference, its `data` or `layer`
  reference moved, or it was replaced under its id.
- **`subscribe` hears overrides as well as edits,** so a drag's preview frames reach the host. The feed wires
  itself to the scene on its first subscriber and unwires on its last.
- **`read` costs what changed.** It asks `changesSince` and compares only the nodes named. When the scene
  answers `'unknown'`, it walks every node and still reports a plain delta, not a reset.

## Its readers

| Reader | Keeps | Section |
|---|---|---|
| The visibility index | Which nodes can be on screen. | [§4.12](../04-drawing/12-large-scenes.md) |
| The pick index | A spatial index for hit tests. | [§5.16](../05-input/16-picking.md) |
| Cached scene layers | A stamp per scene layer, so an edit to one layer leaves the others' caches alone. | [§4.5](../04-drawing/05-render-layers-and-slots.md) |
| The render worker | A copy of the scene in a worker, sent as diffs. | [§4.12](../04-drawing/12-large-scenes.md) |
| kernel3d's pick index | The same for a 3D host. | [§10.1](../10-other-spaces/01-3d.md) |
| `createPoseFeed` | The last reported snapshot of each node. | Above |

## Read from

`packages/core/src/core/scene/`: `sceneChanges.ts`, `sceneTouches.ts`, `touchJournal.ts`, `poseWrites.ts`
(to the end of its types), `poseRemovals.ts` (its interface), `poseFeed.ts`, `layoutTypes.ts`,
`outsideReads.ts` and `nodeMemo.ts` for the ambient generations, and `scene.ts` (`loadState`); the callers of
`changesSince` under `packages/core/src/canvas/` (`reach/`, `pickIndex/`, `renderWorker/page/sceneDiff.ts`,
`sceneLayerStamps.ts`) and `packages/kernel3d/src/picking/pickIndex.ts`, by name and module comment only; and
`packages/core/src/barrel/scene.ts` and `import-shims/engine.ts` for the exports (2026-12-12).

Not yet covered here, and still to be read from the source: how each reader in the last table uses the feed.
