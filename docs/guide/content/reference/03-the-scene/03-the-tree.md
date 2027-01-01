---
packages: [core, editing]
---

# 3.3 The tree

The **tree** is a scene's structure. Every node has one parent or none, every parent holds its children in an
order, and that order, with the layers, is the order the scene paints in. This page covers making, moving,
reordering, and removing those links, what a removal takes with it, render order as a rule of the tree,
groups, marks that have children, and the rules for what may be dropped where.

The tree is `@weasel-js/core`'s. The `group` and `ungroup` actions, and the two that enter and leave a group,
are `@weasel-js/editing`'s.

| Names | Import from |
|---|---|
| `add`, `move`, `reorder`, `remove`, `removeMany`, `removalClosure` | Members of a `Scene` |
| `ops.insert`, `ops.delete`, `ops.insertNode`, `ops.deleteNode`, `ops.reparent`, `ops.reorder`, `ops.moveToIndex`, `ops.setChildOrder` | `@weasel-js/core/ops` |
| The op argument types, `SiblingSlot`, `locateChild`, `canBringForward`, `canSendBackward`, `inPaintOrder`, `slotAbove`, `booleanGroupFields` | `@weasel-js/core` |
| `childVerdict`, `swappable`, `refusalOf`, `pressTarget`, `isEnterable`, `reachableInGroup`, `createEnteredGroup`, `useEnteredGroup`, `createEnteredGroupScope`, and the types `CanDropIntoDep`, `CanSwapDep`, `DropVerdict`, `DropRefusal`, `ChildReader`, `EnteredGroupApi` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `groupAction`, `ungroupAction`, `createEnterGroupAction`, `createLeaveGroupAction` | `@weasel-js/editing` |

The scene's methods, the ops, and the rule functions run without React. The React pieces are `useDepSource`,
the hook that registers a drop rule, and `<SceneCanvas>`, which takes the entered group as a prop.

The reads that walk the tree (`childrenOf`, `ancestorsOf`, `roots`, `renderOrder`) are
[§3.1](01-a-scene.md#reading). What a node is, its kinds, and its flags are [§3.2](02-nodes.md). Layers are
[§3.4](04-scene-layers.md), and what a parent's pose does to its children's is
[§3.5](05-poses-and-frames.md). Ops in general, batches, and refused edits are
[§3.12](12-changing-a-scene.md). The guide teaches the tree in
[Chapter 5](../../05-the-scene-tree.md), and grouping in [Chapter 8](../../08-selection-and-groups.md).

## Parent and children

A node's `parent` is the id of its parent, or `null` for a root. A parent's `children` is its children's ids
in **child order**, and `scene.roots` is the same list for the nodes with no parent. Index 0 of either list
paints first, at the back, and the last entry paints in front.

| Method | Signature | What it does | Records nothing when |
|---|---|---|---|
| `add` | `(spec: AddNodeSpec) => NodeId` | Makes a node under `spec.parent`, or as a root when that is absent or `null`, at `spec.index`, or at the end when that is absent. Returns its id. | |
| `move` | `(id: NodeId, parent: NodeId | null, index?: number) => void` | Puts `id` under `parent`, or among the roots for `null`, at `index` in that list, or at the end when `index` is absent. | The parent is unchanged and `id` is already at that index. |
| `reorder` | `(id: NodeId, index: number) => void` | Puts `id` at `index` among its current siblings. The parent never changes. | `id` is already at that index. |
| `remove` | `(id: NodeId) => void` | Removes `id`, its whole subtree, and every node that derives from any of them. | |
| `removeMany` | `(ids: readonly NodeId[], options?: RemoveOptions) => void` | `remove` over several nodes as one undo step, leaving the nodes in `options.keep`. | `ids` is empty. |
| `removalClosure` | `(ids: readonly NodeId[], options?: RemoveOptions) => readonly NodeId[]` | A read: every node `removeMany` would take, given the same. | |

Each edit is one undo step ([§3.12](12-changing-a-scene.md)).

- **An index is where the node ends up.** It is counted in the list as it stands without the node, so
  `reorder(id, 0)` makes `id` the first child and `move(id, parent, 1)` makes it the second. `move(id, parent)`
  with the parent it already has and no index sends it to the end.
- **An index is held to the list.** It is truncated to an integer. A negative index and `NaN` both mean the
  start, and an index past the end, `Infinity` included, means the end. Nothing throws on an index, unlike a
  layer index ([§3.4](04-scene-layers.md#layer-edits)).
- **`move` changes the links and nothing else.** The node keeps its `layer`: a move never retags, and it
  throws when the layer it has would sit below the new parent's. The node also keeps its stored `pose`, which
  is now read in the new parent's frame. Where poses compose, as they do by default, the node jumps on screen
  by the difference between the two frames, and `rebaseLocalPose` answers the pose that keeps it in place
  ([§3.5](05-poses-and-frames.md)).
- **Undo puts a moved node back** under the parent it left, at the index it had.
- **A parent with a `layout` re-arranges in the same undo step** when a child joins it, leaves it, or changes
  place in it ([§3.9](09-layout.md)).
- **A parent that loses its last child keeps an empty `children` list,** which `isLeaf` and `hasChildren`
  read as no children ([§3.2](02-nodes.md#a-node)).

What each edit refuses, by throwing before it changes anything:

| Refusal | `add` | `move` | `reorder` | `remove`, `removeMany` |
|---|---|---|---|---|
| An id the scene does not hold (`SceneMembershipError`) | `spec.parent` | `id` or `parent` | `id` | Any of the ids |
| An id the scene already holds (`SceneMembershipError`) | `spec.id` | | | |
| A lock | A locked parent or a locked layer | A locked `id`, or a locked `parent` | A locked `id` | A locked node anywhere in the closure |
| A cycle | | `parent` is `id` or one of its descendants | | |
| The layer floor | `spec.layer` is below the parent's | `id`'s layer is below `parent`'s | | |

- **`move(id, null)` is never refused for its layer.** A root has no parent to paint beneath.
- **A lock covers the subtree and the layer** ([§3.2](02-nodes.md#flags)). `scene.unlocked(fn)` lifts it.
- **The layer floor** is [§3.4](04-scene-layers.md#order): a child sits on its parent's layer or above it.
- **`add` also throws on a layer the scene does not have** ([§3.2](02-nodes.md#what-add-takes)).

### What a removal takes

`remove` and `removeMany` take the **removal closure** of the ids they are given:

1. each id and its whole subtree;
2. every node that lists one of those in its `dependsOn`, directly or through a chain of such lists;
3. the subtree of each node found in step 2, and what derives from those, until nothing more is found.

- **A dependent can be anywhere in the tree,** so one removal can delete nodes the caller never named and
  unlink several separate subtrees at once.
- **`dependsOn: 'children'` does not cascade.** A parent that derives from its children outlives them: removing
  a child leaves the parent, and an emptied group is still a group
  ([§3.7](07-derived-nodes.md)).
- **`removeMany` reads the tree once, before anything goes.** An id that another id's removal would take is
  absorbed and not removed twice, so a whole selection can be passed as it is.
- **One locked node refuses the whole removal.** Nothing is removed.
- **`keep` leaves a node in place.** `removeMany(ids, { keep })` neither takes a kept node nor follows it to what
  only it leads to. A kept dependent stays as it is, a lock on it refuses nothing, and it derives without the source
  that went. Keeping a node whose parent goes throws, since it would have nowhere to be.
- **`removalClosure` answers a set, not an order to restore in.** It holds each id once, and it can list a
  dependent before the parent that dependent sits under. An id the scene does not hold comes back unchanged.
- **Undo restores every removed node where it was,** child order intact, as one step.
- **A removed node leaves the selection,** and its pose override and scroll offset are dropped with it. An
  undo that brings the id back makes a new incarnation ([§3.2](02-nodes.md#ids)).

### Ops that edit the tree

An action edits the tree with ops, which it commits as one undo entry
([§3.12](12-changing-a-scene.md)). Each factory is exported from `@weasel-js/core/ops` under a
short name. The root exports their argument types and not the factories.

| Factory | Arguments | What applying it does | Inverts to |
|---|---|---|---|
| `ops.insert` | `InsertArgs`: `{ node, index?, slot?, cascaded?, label? }` | Adds `node` under `node.parent`, at `index`, or at the end without one. | A delete of `node`. |
| `ops.delete` | `DeleteArgs`: `{ node, index?, slot?, cascaded?, label? }` | Removes `node` and everything the scene's removal takes with it, recording each node and its place as it goes. | An insert of every recorded node, parents first. |
| `ops.insertNode` | `(node, index, label)` | `ops.insert` at `index`. A negative `index` adds at the end. | As `ops.insert`. |
| `ops.deleteNode` | `(scene, node, label)` | `ops.delete`, seeded with the index `node` has now. | As `ops.delete`. |
| `ops.reparent` | `ReparentArgs`: `{ id, fromParentId, toParentId, fromIndex?, toIndex?, fromSlot?, toSlot?, label?, coalesceKey? }` | Moves `id` under `toParentId` at `toIndex` or `toSlot`, or at the end with neither. | A reparent back to the slot it found `id` in. |
| `ops.reorder` | `ReorderArgs`: `{ ids, direction, label?, prevOrders? }` | Shifts each of `ids` within its own parent's child order. | A write of each touched parent's earlier order. |
| `ops.moveToIndex` | `MoveToIndexArgs`: `{ ids, parentId, index, label?, prevPositions? }` | Moves those of `ids` that are children of `parentId` into one run starting at `index`. | A write of the earlier order. |
| `ops.setChildOrder` | `SetChildOrderArgs`: `{ orders: ChildOrder[], label?, prevOrders? }` | Writes the whole child order of each parent listed. A `ChildOrder` is `{ parentId, ids }`. | A write of the orders it replaced. |

- **`ops.reparent` writes no pose.** Pair it with `ops.setPose` to keep the node where it is drawn, as `group`
  and `ungroup` do. Its label defaults to `'Reparent'` and its `coalesceKey` to `reparent:<id>`.
- **`ReorderDirection`** is `'forward'`, `'backward'`, `'front'`, or `'back'`. Forward is one step toward the
  front, which is later in the child list. A run of adjacent ids moves as a block, and the ids keep their own
  order. The label defaults to `'Bring forward'`, `'Send backward'`, `'Bring to front'`, or `'Send to back'`.
- **`canBringForward(list, ids, layerOf)` and `canSendBackward(list, ids, layerOf)`** say whether that step would
  change `list`, so a button can be disabled when it would not. The op steps among the siblings on each id's own
  layer, so a toolbar passes `layerOf`, `(id) => scene.get(id)?.layer`; without it they answer for the flat list.
- **`ops.moveToIndex` counts `index` among the siblings that stay,** held to either end. The moved ids keep
  their relative order, and `Infinity` means the front.
- **A `SiblingSlot`** is `{ index: number; before?: string | null }`: a place among siblings as the id of the
  sibling that follows (`null` for last), with the ordinal as the fallback when that sibling is gone. An
  `index` of `-1` and no `before` means the end. The ops record slots because an undo replays a batch's
  inverses in reverse, against lists that are not yet refilled, where an ordinal alone would land wrong.
  `index` and `toIndex` are shorthand for a slot with only an ordinal.
- **`ops.delete` and `ops.reparent` read the node's slot again as they apply,** so the `index` or `fromIndex`
  one was built with is only a starting value. A delete of a node that an earlier op's cascade already took
  removes nothing and undoes to nothing.
- **Over a scene, each op lands in the method above,** so it refuses what the method refuses: a reparent is a
  `move`, an order write is a batch of `reorder` calls, a delete is a `remove`, and an insert is an `add`. An
  order write that names a node that is not a child of that parent, or names one twice, throws
  ([§3.18](18-the-adapter.md)).
- **`locateChild(reader, id)`** answers `{ parentId, index }` for where `id` sits, or `null` when its parent's
  children do not list it. The reader is any object with `getParent` and `getChildren`.

## Render order

Render order is layer-major: the layers from the bottom of the stack to the top, and within a layer the tree
depth-first, a parent before its children and children in child order. The methods that answer it
(`renderOrder`, `renderOrderNodes`, `nodesOnLayer`, `renderOrderCompare`) are
[§3.1](01-a-scene.md#reading).

- **A parent paints under its children,** and a later sibling's whole subtree paints over an earlier one's,
  when they share a layer.
- **Layers cut across the tree.** A child tagged to a higher layer than its parent is listed with that layer,
  above everything on the layers below, and is still its parent's child for every other purpose. No child
  paints below its parent, because no child may be tagged below its parent's layer
  ([§3.4](04-scene-layers.md#order)).
- **It is worked out again after any edit on this page, and after `setLayer`.** Pose and data edits leave it
  alone.
- **It is structure only.** A hidden node is in it, and so is a child its parent consumes
  ([Marks with children](#marks-with-children)), which the canvas does not paint.
- **`inPaintOrder(scene, nodes)`** answers `nodes` sorted back to front, whatever order they were given in.
  **`slotAbove(scene, parent, front)`** answers the index among `parent`'s children directly above `front`, or
  above the child of `parent` that holds `front`, and `undefined` when `front` is not under `parent`.

## Groups

A **group** is a node of `kind: 'group'`. It is in the tree like any other node, with an id, a layer, and a
pose, and its members are its children: the scene keeps no other record of membership. A group is not a
selection, which is a transient set of ids
([§1.3](../01-orientation/03-words-with-fixed-meanings.md#group-is-not-selection)). How a group is drawn and
hit is [§3.2](02-nodes.md#kinds).

- **Removing a group removes its members,** as removing any parent removes its subtree. Ungrouping is what
  keeps them.
- **A group's pose is a frame.** Under the default composition its members' poses are stored relative to it,
  so writing the group's pose moves them all ([§3.5](05-poses-and-frames.md)).

### `group` and `ungroup`

`group` and `ungroup` are actions of `@weasel-js/editing` (`groupAction` and `ungroupAction`), not ops and not
scene methods. Each plans a batch of the ops above and commits it as one undo entry. Both are in
`presets.group` and so in `presets.edit` (`@weasel-js/editing/presets`), and both read the `scene`,
`operands`, and `applyOps` deps ([§5.4](../05-input/04-deps-dependencies.md)). `group` reads `insert` too, for the
new group's data, and `presets.group` includes `presets.insert`, which sources it.

| | `group` | `ungroup` |
|---|---|---|
| Default key | Mod+G | Shift+Mod+G |
| Acts on | The selected nodes that no other selected node holds. Pages and the page run are left out. | Each selected group, and each selected node that consumes its children. A selected mark is otherwise ignored, children or not. |
| The batch | `ops.insert` of a new group with the data below, then for each member `ops.reparent` into it and `ops.setPose`. | For each child `ops.reparent` out and `ops.setPose`, then `ops.setDependsOn` for each node that derives from a dissolved group, then `ops.delete` of each group. |
| Where things land | The group goes under the members' lowest common ancestor, on their layer, in the slot above the frontmost member. Members keep their stacking inside it. | Each child goes to the group's parent, in the group's place and in order. |
| On screen | Nothing moves, but for the page rule below. The group's box is the world envelope of its members' pose boxes, each measured under its rotation and `transform`; a stroke is not counted. | Nothing moves. |
| Selected after | The new group. | The freed children. |
| Disabled when | No node is selected apart from pages, the members are on more than one layer, or a member, the parent they land in, or a node that follows a member is locked. | No selected node dissolves, or a node it would move, rewrite, or remove is locked. |

- **A new group's data comes from the canvas.** `group` asks the `insert` dep's `peek` for the kind `group`,
  handing it the members' ids and their world box, and takes the answer's `data`. So a `group` entry in
  `insertNodeFactories` ([§6.6](../06-editing/06-making-shapes.md)) gives an app's groups their data; with none
  it is `{}`.
- **Members must share a layer.** `group` puts the new group on it.
- **A group of one is allowed.** `group` needs one selected node, not two.
- **Nested groups dissolve together.** When a selected group is inside another selected group, the inner
  children land past both, under the nearest ancestor that is not dissolving.
- **`ungroup` cascades nothing.** A node that lists a dissolved group in its `dependsOn` drops it from the list
  first, so deleting the group takes no dependent with it.
- **Either is disabled when a node could not keep its place:** a frame it would land in cannot be inverted, or
  the new group's pose would not be finite.
- **Pages change where a new group goes.** In a paged scene with the pasteboard off, members that lie off
  every page move onto one, and a node that follows a member onto another page moves as the follower rule
  says ([§3.10](10-pages.md)).

The actions' bindings, and the reorder and swap commands beside them, are
[§6.3](../06-editing/03-arranging.md).

### Entering a group

A press on a node inside a group selects the outermost group above it. **Entering** a group moves that
boundary: presses resolve inside the entered group, and nothing outside it takes a hit. The entered group is
editing-session state held beside the selection. It is not scene data, so it is never saved and never undone.

| Name | Signature | What it is |
|---|---|---|
| `EnteredGroupApi` | `{ get(): NodeId | null; enter(id: NodeId): void; leave(): void; leaveAll(): void; subscribe(fn: () => void): () => void }` | The store. |
| `useEnteredGroup` | `(scene) => EnteredGroupApi` | The scene's own store: the same one for every caller, and the one a `<SceneCanvas>` over that scene uses when it is given no `enteredGroup` prop. Despite the name it is not a hook, and can be called anywhere. |
| `createEnteredGroup` | `(scene) => EnteredGroupApi` | A separate store with nothing entered, to pass as `<SceneCanvas enteredGroup>`. |
| `isEnterable` | `(node) => boolean` | Whether a node can be entered: a group, or a node with `consumesChildren`. |
| `reachableInGroup` | `(scene, group: NodeId | null, id: string) => boolean` | Whether `id` can be reached while `group` is entered. Picking, region selects, and select all ask it. |
| `pressTarget` | `(tree, hitId: string, entered: string | null) => string` | The node a press on `hitId` selects. `tree` is `{ getParent(id), getNode(id) }`. |
| `createEnteredGroupScope` | `({ entered, scene, dimAlpha? }) => NodeScope` | The entered group as a scope: a node outside it gets the alpha `dimAlpha` (default 0.3) and takes no hits. |

- **`enter(id)` does nothing for a node that cannot be entered.** `leave()` moves to the nearest enterable node
  above the current one, or to none, and `leaveAll()` leaves every level.
- **The store remembers the levels above.** `get()` answers the innermost remembered node still in the scene,
  so removing the entered group lands on the one above it, and an undo that brings it back lands on it again.
- **Reach.** With a group entered, a node is reachable when it is inside that group at any depth, is not the
  group itself, and has no ancestor below the group that consumes its children. With nothing entered, every
  node is reachable that no ancestor consumes.
- **Which node a press selects.** `pressTarget` climbs from the hit node and answers the outermost
  `kind: 'group'` ancestor below the entered group, or the hit node when there is none. Inside an entered
  group that selects its direct members, a nested group as one. A page or the page run stops the climb as the
  entered group does.
- **On a canvas.** `<SceneCanvas>` frames the entered group's box and gives no hit to a node outside it. What
  is drawn or pasted while a group is entered lands in it, unless another source of the `insertInto` dep
  names a parent.
- **The actions.** Editing's `group.enter` (`createEnterGroupAction`) enters the group that a press at a
  double-click would select, and declines when that node cannot be entered. `group.leave`
  (`createLeaveGroupAction`) leaves one level on Escape, and on a press under the select tool leaves every
  entered group whose box does not hold the point ([§6.1](../06-editing/01-selecting.md)).

## Marks with children

Having children is not a kind ([§3.2](02-nodes.md#kinds)): a mark can be a parent, and its children's poses
are stored in its frame as a group's are. The tree treats a mark with children differently from a group in
these ways:

| | A group | A mark with children |
|---|---|---|
| A press on a child | Selects the outermost group above it. | Selects the child, unless a group is above the mark. `pressTarget` climbs to groups only. |
| A drop, an insert, or a paste into it | Taken by default. | Refused by default ([Drop rules](#drop-rules)). |
| `ungroup` | Dissolves it. | Ignores it, unless it consumes its children. |
| Entering | Can be entered. | Cannot, unless it consumes its children. |

- **Parts of a mark.** A child that is content its parent owns, such as the label inside a box, is added with
  `pickable: false`. A click on it then lands on whatever is behind it, normally its own parent. It still
  paints, still clips, and can still be selected by id ([§3.2](02-nodes.md#flags)).
- **A node that consumes its children** declares `consumesChildren: true`. Its children are the operands of
  its own geometry and are drawn only through it: the canvas paints none of them, and a press, a region
  select, or select all reaches one only while that node, or a group inside it, is entered. They are still
  its children in `childrenOf` and in render order.
- **The boolean group is the kit's one.** `booleanGroupFields()` answers the fields that make it:
  `kind: 'mark'`, `consumesChildren: true`, `dependsOn: 'children'`, a `derivePath` of `booleanOfChildren`,
  and a `derivePose` of `unionOfChildren` ([§3.7](07-derived-nodes.md)).

## Drop rules

Two deps decide what the tree accepts from a gesture or a command. Neither is a `<SceneCanvas>` prop: a host
registers one with `useDepSource('canDropInto', () => fn)` or `useDepSource('canSwap', () => fn)`
([§5.4](../05-input/04-deps-dependencies.md)). The scene's own methods do not ask them, so `scene.move`
puts any node under any parent the table under [Parent and children](#parent-and-children) allows.

```ts
type CanDropIntoDep = (
  parent: string, ids: readonly string[], leaving?: readonly string[], arriving?: readonly ArrivingNode[],
) => DropVerdict;
interface ArrivingNode { kind?: 'mark' | 'group'; data?: unknown }
type DropVerdict = boolean | DropRefusal;
interface DropRefusal { refuse: string }
type CanSwapDep = (a: string, b: string) => boolean;
```

### Dropping into a parent

`childVerdict(scene, parent, ids, canDropInto, leaving?, arriving?)` is the one rule for whether `parent` takes `ids` as children,
by a drop, an insert, or a paste. It checks in this order and answers with the first that applies:

| Case | Verdict |
|---|---|
| `parent` is not in the scene (removed since it was picked). | `false` |
| `parent` is locked or hidden. | `false` |
| `parent`'s frame cannot be inverted, so nothing stored in it could keep its place. | `false` |
| `parent` is the page run. | `true` only when there is at least one id and every one follows other nodes across pages. Never for an insert. |
| `parent` is a page or is on one, and an id follows nodes that are not all on that page. | `false` |
| A `canDropInto` dep is registered. | Its answer. |
| Otherwise, by kind. | `true` for a group, `false` for a mark. |

`leaving` names children of `parent` that leave it in the same edit. `arriving` names nodes that would join it and are
not in the scene yet, with `ids` empty: one for each root a duplicate, a clone, or a paste copies, and one for an
insert, whose `data` is left out because its container is picked before the node is built. A container with a capacity
counts `ids` and `arriving` in, and `leaving` out.

| A verdict of | Means |
|---|---|
| `true` | The nodes land. |
| `false` | A silent no. A drag passes over this parent to the nearest one around it that takes the nodes, and an insert or a paste goes to its page or the top of the tree. A copy beside its source lands all the same. |
| A `DropRefusal` | A no the user is told about. A drag over the parent draws it refused, with `refuse` beside the pointer, and a release there moves nothing. An insert's or a clone's drag draws the same and adds nothing; Duplicate and Transform Again are disabled for the reason; and a click that places a shape, or a paste, adds nothing and reports it ([§5.3](../05-input/03-actions.md#refusals-and-notices)). |

`refusalOf(verdict)` answers the reason a verdict gives, or `null` for `true`, `false`, and `undefined`. The
drag that asks is the move action's ([§6.2](../06-editing/02-transforming.md)), and what a layout does
with a drop is [§3.9](09-layout.md).

### Swapping two nodes

`swappable(scene, a, b, deps?)` is the one rule for whether two nodes may trade places, by a swap drop or the
`swap` command. `deps` holds the `canSwap`, `canDropInto`, and `poseDescriptor` deps, all optional.

1. The fixed rules, which no dep overrides: `a` and `b` are different nodes in the scene, neither is a page or
   the page run, neither is locked, and neither is inside the other.
2. Under two different parents, each parent must take the other node by `childVerdict`. The roots take any.
3. A `canSwap` dep, when one is registered, then decides.
4. Otherwise the two swap when they are of one `kind` and their bounds, as the pose descriptor measures them,
   have the same width and height to within one part in a million.

## Read from

`packages/core/src/core/scene/`: `types.ts`, `treeEdits.ts`, `treeOrder.ts`, `treeReads.ts`, `treeShape.ts`,
`nodeStore.ts`, `kitOps.ts`, `dependents.ts`, `renderOrder.ts`, `renderRank.ts`, `stackIndex.ts`,
`layerStack.ts` (`assertSubtreeLayer`), `lockGuard.ts`, `sceneMutators.ts`, `nodeTypes.ts`, `booleanGroup.ts`,
`booleanOfChildren.ts`, `arrivalTypes.ts`, `README.md`, and the test `scene.nodes.test.ts`;
`packages/core/src/core/ops/`: `create.ts`, `delete.ts`, `nodeOps.ts`, `reparent.ts`, `slot.ts`, and
`reorder/` (`index.ts`, `algorithms.ts`, `setChildOrder.ts`); `packages/core/src/interactions/actions/`:
`admitsChild.ts`, `canSwap.ts`, `dropVerdict.ts`, `layoutDeps.ts`, `engineDeps.ts`, and `groupSlot.ts`;
`packages/core/src/canvas/`: `pressTarget.ts`, `deps/enteredGroup.ts`, `SceneCanvas/pointerProps.ts`, and
`SceneCanvas/useScenePicking.ts`; `packages/core/src/domains/selection/enteredGroupScope.ts` and
`enteredGroupFrame.ts`; `packages/core/src/core/pages/pagePlacement.ts` (`groupingSite`);
`packages/editing/src/actions/edit/group.ts`, `actions/group/enterGroup.ts`, `tools/select/groupEntry.ts`,
`actions/reorder/reorder.ts`, `actions/swap/action.ts`, `actions/lockedWrites.ts`, and `presets/edit.ts`;
`packages/routing/src/interactions/actions/depRegistry.tsx` (`useDepSource`), `packages/registry/src/signals/part.ts`,
and `packages/modes/src/scopingLayer.ts`; `packages/core/src/barrel/`, `import-shims/ops.ts`, and
`import-shims/engine.ts` for the import paths; and `docs/taxonomy.md` ("Group vs Selection") (2026-12-12).

Not yet covered here, and still to be read from the source: carrying descendants when only a parent's pose is
written (`carriedDescendants`, `heldInFrame`, `sceneCarrySource`), hit-testing that descends through parents
(`createNestedHitTester`), `rootsAmong` and the other helpers that reduce a selection to its outermost nodes,
how the move action picks a drop target and reparents on release, and the adapter members the tree ops write
through (`setParent`, `setChildOrder`, `insertNode`, `removeNode`, `getRemovalClosure`).
