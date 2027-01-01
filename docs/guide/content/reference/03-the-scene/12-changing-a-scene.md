---
packages: [core]
---

# 3.12 Changing a scene

A scene's document changes in two ways: through the scene's own methods, the **direct mutators**, and through
**ops**, invertible mutations that an action builds and hands to `scene.applyBatch` as one undo entry. Either
way, each write becomes a **kit op**, a registered op kind under the reserved `kit:` prefix with a
serializable payload, and that is what the scene records. This page says what each write records and the
rules around recording: batches, untracked writes, edit passes that join an edit, arrival handlers,
quantizing, and the edits a lock refuses.

| Names | Import from |
|---|---|
| The `Scene` methods on this page | `@weasel-js/core` and `@weasel-js/core/engine` (the `Scene` type) |
| The op factories, under short names (`insert`, `setPose`, and the rest) | `@weasel-js/core/ops`, conventionally `import * as ops` |
| `applyOpsTo`, `dispatchApplyBatch`, `writtenBy`, `writesLocked`, and each factory's argument type (`SetPoseArgs`, `SetDataArgs`, and the rest) | `@weasel-js/core` |
| `Op`, `createSwapOp`, `SwapOpOptions` | `@weasel-js/history` |
| `commitOps`, `RegisteredOp`, `SceneBatchOptions`, `SceneLandingHooks`, `SceneEditPass`, `SceneEditPassOptions`, `SceneEditSummary`, `SceneEditPasses`, `SceneArrivalHandler`, `SceneArrivalRefused`, `SceneMembershipError`, `QuantizeRule`, `SceneQuantize`, `OUTPUT_GRID_KEY`, `outputGridOf`, `quantizedShape`, `quantizeSize` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `sceneMutators`, `SceneMutators` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `quantizedPreview`, `quantizedNodePose` | `@weasel-js/core/engine` |

None of it needs React. `createScene` and `useScene` take the same options.

The `Op` type and the history engine are [§2.4](../02-foundations/04-history.md). How an undo entry is
stored, labeled, coalesced, and replayed is [§3.13](13-history-on-a-scene.md); what subscribers hear is
[§3.14](14-the-change-feed.md). Tree shape, removal, and the tree ops in full are [§3.3](03-the-tree.md);
flags and `unlocked` are [§3.2](02-nodes.md#flags); layer edits are [§3.4](04-scene-layers.md); layout
strategies and the layout pass are [§3.9](09-layout.md); `scene.doc` and the declared-field setters are
[§3.11](11-document-values.md); page edits are [§3.10](10-pages.md); selection is
[§3.16](16-selection.md). Actions, which build most ops, are [§5.3](../05-input/03-actions.md), and a
gesture's previews are [§5.7](../05-input/07-ongoing-actions.md). The guide teaches ops in
[Chapter 6](../../06-ops.md).

## Direct mutators

Each call is one undo step, or part of the open `batch`. Each checks its arguments first and records nothing
when it throws.

| Method | Writes | Records | Throws |
|---|---|---|---|
| `add(spec)` → `NodeId` | A node, under `spec.parent` when it names one, at `spec.index` or last | `kit:add` | On an id the scene holds, an unknown layer, a locked layer (not for a page or the page run), a locked parent, and a layer below the parent's |
| `remove(id)` | `id`, its subtree, and everything deriving from them | `kit:remove` | On an unknown id, and when any node the removal takes is locked |
| `removeMany(ids)` | `remove` over several roots, as one step. An empty list records nothing | `kit:remove` | As `remove` |
| `update(id, { data })` | The node's `data` | `kit:setData` | On a locked node |
| `setPose(id, pose)` | The node's pose | `kit:setPose` | On a locked node |
| `setLayer(id, layer)` | The node's layer, and every descendant's | `kit:setLayer` per node | On an unknown layer, a locked node or descendant, a locked target layer, and a layer below the parent's |
| `setDependsOn(id, dependsOn)` | What the node derives from: an id list, `'children'`, or `undefined` for nothing | `kit:setDependsOn` | On a locked node |
| `setLayout(id, layout)` | The container's layout: a strategy, a registry key, or `null` | `kit:setLayout` | On a locked node, and a key the registry lacks |
| `move(id, parent, index?)` | `id`'s parent and slot; `parent` `null` makes it a root | `kit:move` | On a locked node, a locked new parent, a cycle, and a layer below the new parent's |
| `reorder(id, index)` | `id`'s slot under its current parent | `kit:move` | On a locked node |
| `setHidden(id, hidden)`, `setLocked(id, locked)` | The node's flag | `kit:setHidden`, `kit:setLocked` | Never on a lock |
| `setUnits`, `setClip`, `setLod`, `setPage`, `setPageRun` | A declared field ([§3.11](11-document-values.md#declared-field-setters)) | `kit:setUnits` and the rest | On a locked node |
| `doc.set(key, value)` | A document value ([§3.11](11-document-values.md#scenedoc)) | `kit:setDoc` | Never on a lock |

- **An id the scene does not hold throws `SceneMembershipError`.**
- **Writing what the node holds records nothing.** Pose and data compare structurally over plain objects and
  arrays, anything else by identity; a `move` or `reorder` that lands the node where it is, a layer, layout,
  flag, or `dependsOn` it already has, all record nothing.
- **`setLayer` on a container is one step** of one `kit:setLayer` per node in the subtree: lowered nodes top
  down, then raised ones bottom up, so no step puts a child below its parent. A node already on `layer` records
  nothing, whatever its descendants are on.
- **`setDependsOn` order counts:** `[b, a]` is not `[a, b]`.
- **`setPose` on a laid-out container's child, or one that resizes a laid-out container,** runs the layout
  pass in the same step ([§3.9](09-layout.md#the-layout-pass)). A bare call that does so runs as a batch of
  its own, and so does every bare call while an edit pass is added, so what they write lands in its entry.
- **`mintId()`** answers the id `add` would give a spec without one, for code that names a node before it
  exists.

## Kit ops

The payloads below are what an undo entry holds and what a saved history carries. `kit:` kinds are the
scene's own: `registerOp` refuses the prefix.

| Kind | Payload |
|---|---|
| `kit:add` | `{ id, kind, layer, pose, data, parent, index, dependsOn?, dependedBy? }`, the node's stated fields, and its function fields by registry key |
| `kit:remove` | `{ nodes, detached, fnKeys? }`: every node taken, each detached root's `{ id, parent, index }` sorted by index, and function-field keys |
| `kit:setPose`, `kit:setData` | `{ id, from, to }` |
| `kit:setLayer`, `kit:setDependsOn` | `{ id, from, to }` |
| `kit:setLayout` | `{ id, fromKey?, toKey? }`; a strategy with no key lives only in the session |
| `kit:move` | `{ id, fromParent, fromIndex, toParent, toIndex }` |
| `kit:setHidden`, `kit:setLocked` | `{ id, from: boolean, to: boolean }` |
| `kit:setUnits`, `kit:setClip`, `kit:setLod`, `kit:setPage`, `kit:setPageRun` | `{ id, from?, to? }`; absent is undeclared |
| `kit:setDoc` | `{ key, from?, to? }`; absent is no value |
| `kit:setLayerVisible`, `kit:setLayerLocked` | `{ layer, from: boolean, to: boolean }` |
| `kit:setLayerParallax` | `{ layer, from?, to? }` |
| `kit:addLayer`, `kit:removeLayer` | `{ record, index }` |
| `kit:renameLayer` | `{ layer, from, to }` |
| `kit:moveLayer` | `{ layer, from: number, to: number }` |

- **Each kind's inverse is named `revert:<kind>`,** with the same payload, so an undo's step rebuilds as
  itself. `registerOp` refuses that prefix too.
- **Coalescing.** A kit op's coalesce key is its kind and the `id` or `layer` it names, so repeated
  `setPose` on one node merge under `coalesceWindowMs` ([§3.13](13-history-on-a-scene.md)).

## Ops

An op is `{ apply(adapter), invert(), name?, args?, label?, coalesceKey?, elideNoop?, sessionOnly?, replayMemory?, caused?, external? }`
([§2.4](../02-foundations/04-history.md#an-op)). `apply` writes through an **adapter**, any object with the
methods it calls ([§3.18](18-the-adapter.md)), and returns `false` or `'noop'` when it changed nothing.

### Factories

`@weasel-js/core/ops` exports each factory under a short name: the same function as its `create…Op` in core's
source. `ops.insert`, `ops.delete`, `ops.insertNode`, `ops.deleteNode`, `ops.reparent`, `ops.reorder`,
`ops.moveToIndex`, and `ops.setChildOrder` edit the tree ([§3.3](03-the-tree.md#ops-that-edit-the-tree)). The
rest:

| Factory | Arguments | Adapter method | Default `coalesceKey` |
|---|---|---|---|
| `ops.setPose` | `SetPoseArgs`: `{ id, from, to, label?, coalesceKey? }` | `setPose` | `transform:<id>` |
| `ops.setData` | `SetDataArgs`: `{ id, from, to, label?, coalesceKey? }` | `setData` | None |
| `ops.setLayer` | `SetLayerArgs`: `{ id, from, to, label?, coalesceKey? }` | `setLayer` | `setLayer:<id>` |
| `ops.setDependsOn` | `SetDependsOnArgs`: `{ id, from, to, label?, coalesceKey? }`, each side an id list, `'children'`, or `undefined` | `setDependsOn` | None |
| `ops.setHidden`, `ops.setLocked` | `NodeFlagArgs`: `{ id, from, to, label?, coalesceKey? }` | `setHidden`, `setLocked` | None |
| `ops.setLayout` | `SetLayoutArgs`: `{ id, from, to, label?, coalesceKey? }`, each side a `LayoutRef` | `setLayout` | None; label `'Set layout'` |
| `ops.setPath` | `SetPathArgs`: `{ id, from, to, label?, coalesceKey? }`, each side `SetPathFields` `{ path, closed, params }` | `setPath` | `setPath:<id>` |
| `ops.setText` | `SetTextArgs`: `{ id, from, to, label?, coalesceKey? }` | `setText` | `setText:<id>` |
| `ops.setSelection` | `SetSelectionArgs`: `{ from, to, label? }` | `setSelection` | None |
| `ops.arrange` | `(args: ArrangeArgs, compute?)`: `{ placed?: ArrangedPose[]; arranged?: string[] }` | `setLayoutPose`, else `setPose` | `arrange:` and the sorted ids it moved |
| `ops.geometryData` | `(projection, node, m, to, label)` | `setData` | `setData:<id>` |

- **A value op reads the node before it writes.** Where the adapter has `getNode`, the op reports a no-op
  when the node already holds `to`, and records for undo what the node held, not the `from` it was built
  with, when another write has overtaken that `from`. Without `getNode`, it compares `from` with `to`. It
  calls the adapter's setter either way.
- **`ops.setSelection` reads `getSelection`** where the adapter has one, and compares `from` with `to`
  otherwise ([§3.16](16-selection.md#selection-in-history)).
- **`ops.arrange` with `arranged`** names containers its writes have settled: neither the layout pass nor an arrival
  handler arranges them again for what the edit did before it. A later op that changes one is settled as usual.
- **`ops.arrange` decides its writes on first apply,** by calling `compute`, and replays those writes on
  every later apply, so a redo or a rebuilt op writes what the first apply wrote. It reports a no-op when it
  writes nothing and is then left out of the entry (`elideNoop`). The scene appends one to every op-driven
  edit; see [Arrival handlers](#arrival-handlers).
- **`ops.geometryData`** answers `undefined` when no `GeometryProjection` is wired or it returns nothing, so
  an adapter without `setData` is never called.
- **`createSwapOp`, from `@weasel-js/history`,** builds the op for a value the caller holds. It takes `SwapOpOptions`,
  `{ name, label, before, after, emit, coalesceKey? }`, calls `emit`, and never touches the scene.
- **`ops.setPath` and `ops.setText` have no scene method behind them.** The adapter the default actions
  commit through does not cover them; their surfaces' owners do.
- **Op names.** A saved history rebuilds an op from its `name` and `args`. An op is named for its factory's
  short name, except these: `ops.setPose` builds `'transform'`, `ops.insertNode` and `ops.deleteNode` build
  `'insert'` and `'delete'`, and `ops.geometryData` builds `'setData'`. `createSwapOp` takes the name it is given.

`writtenBy(scene, ops)` answers the pose, data, and parent each node would have after `ops`, by id, without changing
the scene, or `null` when the ops cannot be read that way. A node only reparented, relayered, inserted, or
removed is not in it. `writesLocked(scene, ops)` answers whether applying them would run into a lock: a write, move,
relayer, reorder, or removal of a locked node, or anything put in a locked container or on a locked layer. It reads
the ops the same way, up to the first it cannot, and is true of any edit in a read-only session. Inside
`scene.unlocked` it is false, as the scene refuses nothing there.

### Applying ops

```ts
scene.applyBatch(ops: Op[], label: string, adapter: unknown): boolean;
```

Applies `ops` in order against `adapter` as one undo entry.

- **Where the entry goes:** into the open `batch` when there is one, else onto the active journal, else onto
  the scene's history ([§3.13](13-history-on-a-scene.md#journals-over-a-scene)).
- **What it records.** Each op is recorded as the kit ops it caused through the scene. An op that wrote no
  scene state, such as `ops.setSelection` or an app's op over its own store, is recorded as itself, bound to
  `adapter`. Undo restores the recorded writes and never calls the `invert()` of an op that wrote scene state.
- **An op that writes both** the scene and state elsewhere names the part elsewhere as an op, through `external()`.
  That op is recorded beside the kit ops, so undo, redo, and a batch that throws restore both halves. An op without
  `external()` writes one or the other: beside a scene write, what it wrote elsewhere is not in the entry.
- **What an op states is not recorded.** An op applied over a document that already holds its result, as
  after an `untracked` preview, records a write from that value to itself, and undo goes nowhere. Put the
  document back first.
- **All or nothing.** When an op throws, every write the batch made is taken back and the throw propagates.
- **Returns `false`** when the arrival handler refused the batch, which is then reverted and unrecorded.
  Inside `batch` it returns `true`, and the enclosing batch may still refuse.
- **Throws inside `untracked`,** since it exists to record.
- **Coalescing.** The entry merges with the one before it under `coalesceWindowMs` when the ops' coalesce keys
  match; each kit op is keyed under the key of the op that caused it.

Three helpers sit in front of it:

| Function | What it does |
|---|---|
| `commitOps(deps, ops, label, { select? })` | An action's commit. Calls `deps.applyOps` when the consumer supplies one, else `scene.applyBatch` through the default commit adapter. `select` adds an `ops.setSelection` onto the operands, so undo restores them. Answers whether an entry was committed: `false` for no ops, nowhere to commit, or a refusal. |
| `dispatchApplyBatch(adapter, ops, label?)` | Calls `adapter.applyOps(ops, label)` when the adapter has one, else `applyOpsTo`. |
| `applyOpsTo(adapter, ops, label?)` | Calls each op's `apply(adapter)` in order. Ignores `label` and records nothing of its own. |

`sceneToAdapter`'s `applyOps` with a label is `scene.applyBatch`. Without one it is `applyOpsTo`, so each op
lands in a scene method that records it as a bare call does; wrap the call in `untracked` for writes history
should not see. `sceneMutators(scene)` answers the scene-backed write-through methods every such adapter
shares ([§3.18](18-the-adapter.md)).

## Registered ops

An app teaches the scene an op kind of its own: a pair of functions over a serializable payload.

```ts
interface RegisteredOp<P> {
  apply: (payload: P) => void;
  revert: (payload: P) => void;
  coalesceKey?: (payload: P) => string | undefined;
}
```

| Member or option | What it does |
|---|---|
| `scene.registerOp(kind, handler, { replace? })` | Registers `handler` for `kind`. |
| `scene.recordOp({ kind, payload })` | Applies the payload as an edit: one undo step labeled `kind`, or part of the open `batch`. |
| `scene.registeredOps` | A `Reflection` of every kind the scene knows, the `kit:` kinds included. |
| `ops` (scene option) | `Record<string, RegisteredOp<unknown>>`, registered as the scene is built. |

- **`kit:`, `revert:`, and `adapter:` kinds throw.** The handler already registered under a kind is no change; a different
  one throws `ExtensionConflictError` unless `replace` is set, as for hot reload, and history already recorded
  under the kind then replays through the new handler.
- **`recordOp` on a kind nothing registered throws.**
- **`coalesceKey`** opts the kind into coalescing: two entries of the kind whose keys match inside the window
  merge, and undoing the merged entry calls `revert` with the first payload only. Declare it only when
  `revert` restores an absolute state, never for a relative payload such as a delta.
- **A saved history names the kind,** so a scene that restores or replays it has to register the kind first
  ([§3.13](13-history-on-a-scene.md#saving-history)).

## Batches

```ts
scene.batch<T>(label: string, fn: () => T, options?: SceneBatchOptions): T;
```

Runs `fn` and records every edit it makes as one undo entry labeled `label`, and returns what `fn` returns.

- **A batch inside another joins it.** Only the outermost records an entry, and only when something changed.
- **When `fn` throws,** every write it made is reverted, every session's selection goes back to where it was,
  nothing is recorded, and the throw propagates.
- **The entry's selection** is read when the outermost batch opens, so undo restores the selection from
  before it.
- **Arrivals and passes run once, at the end:** the outermost batch settles its arrivals after `fn` returns,
  then runs the edit passes, all in its entry.
- **Subscribers are notified once,** when it closes.
- **`SceneBatchOptions.coalesceKey`** folds this batch's entry into the one before it when that one carries the
  same key and nothing came between: one entry for a run of batches, such as a color dragged. It needs no
  coalesce window; a `seal` ends the run.

### Work tied to a batch landing

```ts
scene.whenLanded(hooks: SceneLandingHooks): void;   // { commit?: () => void; revert?: () => void }
```

For what a caller keeps beside the scene, which a batch that throws cannot take back for it.

- **`commit`** runs once the outermost edit open now has landed: a `batch`, an `untracked`, an `applyBatch`, an
  undo, or a redo. Its entry is recorded by then, and subscribers have not been notified. Outside any edit it runs
  at once.
- **`revert`** runs instead when the edit it was registered in, or any around it, throws. The scene is already back
  as it was. Hooks revert newest first, and those of a nested batch whose throw is caught run before the enclosing
  batch goes on.
- **A later undo calls neither,** and nor does canceling a journal: the edit landed.
- **An edit `commit` makes is one of its own,** with its own undo entry.
- **A hook that throws** is logged, and the rest run. A `commit` run at once throws to its caller.

## Untracked writes

```ts
scene.untracked<T>(fn: () => T): T;
```

Runs `fn` with every write applied and none recorded, for writes that are not edits: a simulation stepping
poses each frame, or a [stream](20-streaming.md) filling the scene.

- **Undo and redo move between recorded states** and never restore an untracked write. The next recorded edit
  starts from whatever the untracked writes left, so undoing it lands there.
- **A `batch` inside records nothing.** Inside a `batch`, these writes stay out of its entry.
- **Edit passes do not hear them.** Arrivals are still settled, and the arrangement is written untracked too.
- **Throws on `applyBatch` and on `history.apply` and `applyOps`,** which exist to record.
- **When `fn` throws,** its writes are reverted. Subscribers are notified once. When anything changed, the
  history's coalescing run is sealed, so no later edit merges across it.
- **The lock guard still applies.** Combine it with `unlocked` to reach a locked node.

## Edit passes

An **edit pass** hears what a live edit did, once the edit's own writes and its arrivals have landed, and
answers with ops that join the same undo entry.

```ts
scene.addEditPass(pass: SceneEditPass, opts?: SceneEditPassOptions): () => void;
type SceneEditPass = (summary: SceneEditSummary) => readonly Op[] | null;
```

| `SceneEditPassOptions` | Default | Meaning |
|---|---|---|
| `order` | `0` | Passes run by ascending order, ties in the order they were added. |

| `SceneEditSummary` | Holds |
|---|---|
| `added`, `removed` | Node ids. A node added and removed again in one edit is in neither. |
| `posed`, `dataChanged` | Node ids written by `kit:setPose` or `kit:setData`. |
| `reparented` | Node ids that changed parent. |
| `reordered` | Node ids moved among their siblings, keeping their parent. |
| `fieldsChanged` | Node ids whose layer, `dependsOn`, layout, flag, or declared field changed. |
| `docChanged` | The `scene.doc` keys set. |

- **Each pass runs once per edit,** in order, over the summary as it stands at its turn: the edit's changes
  plus what the passes before it wrote, never what it or a later pass writes. So no pass triggers itself or
  another.
- **Its ops apply through the scene's own write-through methods and document reads.** Inside a batch they
  join the batch's entry; outside one they are recorded beside the edit's kit ops.
- **Undo, redo, and history replays never run passes.** They restore an edit whose passes already ran.
- **Untracked writes are not summarized.**
- **While any pass is added,** a bare scene call runs as a batch of its own.
- **When a pass throws,** the edit is reverted with everything it wrote.
- Returns the pass's remover.

## Arrival handlers

When a live edit changes a container's children, order, or size, or poses one of its children, the scene
hands the change to an **arrival handler**, which answers the poses to write into the same edit. With none
installed, a scene that holds a declared layout runs its own layout pass; [§3.9](09-layout.md#the-layout-pass)
says what that pass does.

```ts
scene.setArrivalHandler(handler: SceneArrivalHandler<TPose> | null): () => void;
type SceneArrivalHandler<TPose> = (
  arrivals: ReadonlyMap<NodeId, readonly NodeId[]>,
  changed: ReadonlySet<NodeId>,
  departures: ReadonlyMap<NodeId, readonly NodeId[]>,
) => ReadonlyMap<NodeId, TPose> | null;
```

- **What it is handed** is read once the edit's other writes have landed: each container's arrivals in the
  order they joined, by any `add` or `move`; every container `changed`; and each container's departures. A
  node that left and came back did not depart.
- **It answers poses in each node's stored frame.** They are written as layout writes in the same entry. An
  empty map writes nothing.
- **`null` refuses the edit,** and so does a pose that would move a locked node. The edit is reverted. A call (`batch`, `untracked`, or a bare scene call) throws
  `SceneArrivalRefused`, whose `arrivals` map the refused ids by container and whose `containers` list every
  container the edit changed; `locked` names the locked node, when one is why. An op-driven edit (`applyBatch`, `history.applyOps`, a journal's) does not
  throw: `applyBatch` answers `false`.
- **Only live edits run it.** Undo, redo, and a restored history replay the arrangement decided the first time,
  through the `ops.arrange` op the edit recorded.
- **Installing replaces** the handler before; `null` removes it. The remover does nothing once another handler
  has replaced this one.

## Quantizing

A **quantize rule** keeps nodes on an output target's dot grid, an `OutputGrid` (`{ pitch, origin }`, from
`@weasel-js/geom`) held in `scene.doc` under `OUTPUT_GRID_KEY`, `'kit:outputGrid'`. The app writes the rule
and passes it as the `quantize` scene option; `scene.quantize` reads it back. Without a grid nothing
quantizes.

```ts
interface QuantizeRule<TData, TPose> {
  stored?(node: { data: TData; pose: TPose }, grid: OutputGrid, anchor?: ResizeAnchor):
    { pose?: TPose; data?: TData } | null;
  drawn?(node: { data: TData; pose: TPose }, grid: OutputGrid): TPose;
}
```

- **`stored`** answers the values the document holds on the grid, or `null` when none change. Omit `data` to leave
  it unchanged, or return an own `data` property to replace it, including with `undefined`. The scene runs
  it after every registered edit pass, over each node the edit added, posed, or
  changed the data of, and over every node when the edit set the grid. Locked nodes are passed over.
  Clearing the grid changes nothing.
- **It also runs on construction and load:** the initial nodes and a loaded snapshot are put on the grid
  their document values hold, outside history.
- **It must be idempotent:** run on its own output it answers `null` or the same values. A development build
  checks and warns.
- **`anchor`** is the side a resize holds; absent, the top-left.
- **`drawn`** answers where the node is drawn, handed its world pose. Hit-testing, handles, and every other
  reader keep the stored pose.

| Function | Answers |
|---|---|
| `outputGridOf(scene)` | The grid the document holds, or `undefined`. |
| `quantizedPreview(scene, id, pose, anchor?)` | A live preview pose of node `id` as `stored` would commit it, so the release lands where the preview showed. |
| `quantizedNodePose(scene, node, anchor?)` | The pose `stored` would commit for a node the scene does not hold yet, such as an insert being dragged out. |
| `quantizedShape(scene, node)` | The pose and data `stored` would commit for a node the scene does not hold yet. |
| `quantizeSize(pose, width, height, anchor?)` | `pose` resized to `width` × `height`, holding the right or bottom edge where `anchor` says `max`, else the left or top. |

## Refused edits

- **A lock refuses before anything is written.** An edit to a locked node, an `add` under a locked parent or
  onto a locked layer, a `move` into a locked parent, a `setLayer` onto a locked layer, and a `remove` that
  would take a locked node all throw, naming the node and the verb. The message says to unlock it or make the
  edit inside `scene.unlocked`.
- **Inside a batch or an op-driven edit, a throw takes back the whole edit:** every kit op it applied is
  reverted, newest first, and every session's selection goes back to where it was. Nothing is recorded.
- **An ops batch reaching a locked node is refused the same way,** since each op lands in a scene method.
- **A layout that would move a locked node refuses the edit** as an arrival handler does: a call throws
  `SceneArrivalRefused`, and `applyBatch` answers `false`.
- **Never refused by a lock:** `setHidden`, `setLocked`, `doc.set`, undo, redo, a journal stepping, and a
  revert. A replay restores a state that was legal when it was recorded.
- **`SceneMembershipError`** is thrown by a call naming a node the scene does not hold, or an id it already
  holds.

## Read from

`packages/core/src/core/scene/types.ts`, `sceneEdits.ts`, `treeEdits.ts`, `fieldEdits.ts`, `nodeFlags.ts`,
`declaredFieldSetters.ts`, `docValues.ts`, `layerOps.ts`, `kitOps.ts`, `opTable.ts`, `registeredOp.ts`,
`recorder.ts`, `sceneRecording.ts`, `outerOps.ts`, `appliedLog.ts`, `editPass.ts`, `arrivals.ts`,
`arrivalTypes.ts`, `arrivalWindow.ts`, `lockGuard.ts`, `layerStack.ts`, `nodeStore.ts`, `outputGrid.ts`,
`useSceneOptions.ts`, `sceneMutators.ts`, and `staleReplay.ts` in the same directory;
`packages/core/src/core/ops/` (each factory, `alreadyHolds.ts`, `registry.ts`, `writtenBy.ts`, and
`reorder/`); `packages/core/src/core/applyOps.ts`; `packages/core/src/import-shims/ops.ts` and `engine.ts`;
`packages/core/src/barrel/scene.ts` and `paths.ts`; `packages/core/src/canvas/sceneAdapter/sceneAdapter.ts`;
`packages/core/src/interactions/actions/defaultCommitAdapter.ts` and `geometryProjection.ts`; and
`packages/history/src/op.ts` and `createSwapOp.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: how each write is reported by origin to
`onPoseWrite` (`poseWrites.ts`, owned by §3.14). How a replay skips an op whose node an unrecorded edit changed is
[§3.13](13-history-on-a-scene.md#edits-the-history-did-not-hear-of).
