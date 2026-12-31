---
packages: [editing, core]
---

# 6.3 Arranging

**Arranging** is how input changes where the selected nodes stand relative to each other and to the tree: group
gathers them under a new structural group and ungroup dissolves one, reorder moves them in the stacking order,
align lines up their edges or centers, distribute spaces them evenly, and swap makes two of them trade places.
Each is an immediate action; group, ungroup, and reorder carry default keys, and swap also runs on a drop during a
move.

`@weasel-js/editing`'s root carries the actions (`groupAction`, `ungroupAction`, `reorderForwardAction`,
`reorderBackwardAction`, `alignLeftAction`, `alignCenterXAction`, `alignRightAction`, `alignTopAction`,
`alignCenterYAction`, `alignBottomAction`, `distributeHorizontalAction`, `distributeVerticalAction`,
`swapAction`), the hooks `useAlign` and `useDistribute` with their types, the pure helpers `alignDeltaFor`,
`alignTargetBounds`, and `swapOps`, and the move behavior `swapOnDrop`. `@weasel-js/editing/presets` carries the
presets that install them, and `@weasel-js/editing/groups` names the action groups they sit in (`structure`,
`reorder`, `align`, `distribute`, `swap`). `@weasel-js/editing/engine` registers `groupAction` and `ungroupAction`
in `ENGINE_STANDARD_ACTIONS`, a host of another dimension's set, and none of the others. React is a required peer
of editing (`>=18`); `useAlign` and `useDistribute` need it, and the actions do not call it. The ops
(`ops.reorder`, `ops.setChildOrder`, and the rest under `@weasel-js/core/ops`), the reorder algorithms
(`bringForward`, `sendBackward`, `bringToFront`, `sendToBack`, `canBringForward`, `canSendBackward`), the measured
box (`drawnBoxes`, `poseBoxes`, `DrawnBoxes`), `SpatialReference`, `swappable`, and `CanSwapDep` are core's.

What a group is, render order, the batch group and ungroup commit, and `swappable`'s rule are
[§3.3](../03-the-scene/03-the-tree.md); node kinds, [§3.2](../03-the-scene/02-nodes.md); how a layout container
places its children, [§3.9](../03-the-scene/09-layout.md); ops and batches,
[§3.12](../03-the-scene/12-changing-a-scene.md). Presets are [§5.14](../05-input/14-presets.md), and the
alignment and spacing that snapping offers during a drag are [§5.18](../05-input/18-snapping.md). How a stroke
widens a drawn box is [§2.2](../02-foundations/02-paint-and-stroke.md). Entering and leaving groups is
[§6.1](01-selecting.md); move, flip, and the move's drop order are [§6.2](02-transforming.md); style,
[§6.4](04-style.md); boolean groups, [§6.7](07-booleans.md).

## Presets and bindings

From `@weasel-js/editing/presets`; every preset here includes `selection`.

| Preset | Installs | Included by |
|---|---|---|
| `group` | `groupAction`, `ungroupAction` | `edit` |
| `reorder` | `reorderForwardAction`, `reorderBackwardAction` | `arrange` |
| `align` | the six align actions | `arrange` |
| `distribute` | `distributeHorizontalAction`, `distributeVerticalAction` | `arrange` |
| `swap` | `swapAction` | `arrange` |
| `arrange` | `flip`, `reorder`, `align`, `distribute`, and `swap` | `draw` |

`arrange` brings `flip` too, which is [§6.2](02-transforming.md#flip). The default bindings are the actions' own
`defaultBinding`s, each a `key` spec with `phase: BETWEEN_GESTURES`, so none fires mid-drag:

| Binding id | Key | Modifiers | Action | Params |
|---|---|---|---|---|
| `group.key` | G | Mod | `group` | |
| `ungroup.key` | G | Mod and Shift | `ungroup` | |
| `reorder.forward.adjacent` | `]` | Mod | `reorder.forward` | `distance: 'adjacent'` |
| `reorder.forward.extreme` | `]` or `}` | Mod and Shift | `reorder.forward` | `distance: 'extreme'` |
| `reorder.forward.extremeAlt` | `]` or `‘`, code `BracketRight` | Mod and Alt | `reorder.forward` | `distance: 'extreme'` |
| `reorder.backward.adjacent` | `[` | Mod | `reorder.backward` | `distance: 'adjacent'` |
| `reorder.backward.extreme` | `[` or `{` | Mod and Shift | `reorder.backward` | `distance: 'extreme'` |
| `reorder.backward.extremeAlt` | `[` or `“`, code `BracketLeft` | Mod and Alt | `reorder.backward` | `distance: 'extreme'` |

- **Align, distribute, and swap have no default binding.** Bind them yourself, or reach them through a menu, an
  `<ActionBar group>`, or a palette.
- **Shift+Mod+] lists both characters** because Shift turns `]` into `}` on a US layout. Some browsers take
  Shift+Mod+[ and ] for switching tabs, which is why Alt+Mod gives front and back a second binding; on macOS
  Option turns the brackets into `‘` and `“`, and `code` matches the key on other layouts.
- **Modifier matching is strict.** The adjacent bindings name no Shift, so a shifted press never reaches them.

## Group and ungroup

| Field | `group` | `ungroup` |
|---|---|---|
| `id`, label | `group`, `Group` | `ungroup`, `Ungroup` |
| `group` (action group) | `'structure'` | `'structure'` |
| `eligible` | capability `scene.edit` | capability `scene.edit` |
| `requires` | `scene`, `operands`, `applyOps`, `poseDescriptor` | `scene`, `operands`, `applyOps` |
| Acts on | `rootsAmong` the operands: the selected nodes no other selected node holds, pages and the page run left out | each selected `kind: 'group'` node, and each that consumes its children (a boolean group) |
| Selects after | the new group | the freed children |
| `enabled` | `SelectionRequired` with no content selected; `NotApplicable` when no plan exists; `Locked` | `NotApplicable` when nothing selected dissolves or a child would land in a singular frame; `Locked` |

The batch each commits, where the new group lands, and the rules for layers, nesting, `dependsOn`, and pages are
[§3.3](../03-the-scene/03-the-tree.md#group-and-ungroup). Rules that bite here:

- **`enabled` and `run` read one plan.** `group`'s plan is null when the members span layers, when the new
  group's pose would land in a singular frame or not be finite, when a member cannot be re-expressed in the
  group's frame, or when a node following a member cannot keep its place; `ungroup`'s ops are null when a child
  would land in a singular frame. A `run` with no plan, or a locked one, does nothing.
- **The new group's box is drawn bounds**: the world union of each member's visual bounds through its pose
  descriptor, so a turned member's ink is covered. Its pose is authored from that box (`fromBounds`), and each
  member's pose is rewritten relative to it.
- **The new group takes the slot above the frontmost member** (`slotAbove`), the members ordered back to front
  (`inPaintOrder`) whatever order they were selected in.
- **Neither changes the paint a node shows.** The new group holds `'inherit'` for a fill or stroke a member inherits
  and its own `data` does not state, so the paint of the container it lands in still reaches the member. A member that
  would show another paint, grouped or ungrouped, takes the one it showed as its own.
- **Both commit through `commitOps`** with a `select` list, so the batch ends with a selection op and undo
  restores the old selection.

## Reorder

| Field | `reorder.forward` | `reorder.backward` |
|---|---|---|
| Label | `Bring` | `Send` |
| Variants | `adjacent`, "Bring Forward"; `extreme`, "Bring to Front" | `adjacent`, "Send Backward"; `extreme`, "Send to Back" |
| `group` (action group) | `'reorder'` | `'reorder'` |
| `eligible` | capability `scene.edit` | capability `scene.edit` |
| `requires` | `operands`, `scene`, `applyOps` | `operands`, `scene`, `applyOps` |

`ReorderParams` has one field, `distance`: `'adjacent'` (the default) moves one step, `'extreme'` all the way.
The action turns direction and distance into a `ReorderDirection` and builds one op:

| `ReorderDirection` | From | Algorithm | Default op label |
|---|---|---|---|
| `'forward'` | forward, adjacent | `bringForward(list, ids)` | `'Bring forward'` |
| `'backward'` | backward, adjacent | `sendBackward(list, ids)` | `'Send backward'` |
| `'front'` | forward, extreme | `bringToFront(list, ids)` | `'Bring to front'` |
| `'back'` | backward, extreme | `sendToBack(list, ids)` | `'Send to back'` |

The algorithms take a sibling list in z-order (index 0 at the bottom, the last on top) and return a new list.
`bringForward` and `sendBackward` swap each moving id with its non-moving neighbor, so a run of moving ids moves
as a block and a block already at the end stays. `bringToFront` and `sendToBack` move the ids to the end or the
start, keeping their relative order. `canBringForward(list, ids, layerOf)` and `canSendBackward(list, ids, layerOf)`
answer whether the reorder op's step would change `list`, for a button's disabled state: the op steps each id past the
next sibling on its own layer, so a toolbar passes the layer read, `(id) => scene.get(id)?.layer`. Without `layerOf`
they answer for the flat `bringForward` and `sendBackward`.

- **Reorder works within each parent.** The ids are grouped by their current parent, and each parent's child order
  is rewritten on its own: nothing changes parent.
- **Pages and the page run are left out** (`withoutPageStructure`); pages move through the page API.
- **`enabled`** answers `SelectionRequired` with no content selected, `NotApplicable` when no parent's order
  would change, and `Locked` when the new order shifts a locked node, which keeps its place in the stack. It reads
  `params.distance`, so the extreme variant is judged as extreme.
- **One undo entry labeled `'Reorder'`**, committed through the `applyOps` dep when present, else
  `scene.applyBatch` with `defaultCommitAdapter`. The selection is unchanged, and the `transformFollowers` dep
  does not run: nothing moved in space.

### The ops

`ops.reorder(args)` is `createReorderOp`. `ReorderArgs`:

| Field | Meaning |
|---|---|
| `ids` | The nodes to move. |
| `direction` | A `ReorderDirection`. |
| `label` | Default from the table above. |
| `prevOrders` | `ReorderRestoreEntry[]` (`parentId`, `before`): each touched parent's order before the first apply. Filled in on that apply and written into the op's args, so a reorder rebuilt from saved history still inverts. |

It applies through the adapter's `getParent`, `getChildren`, and `setChildOrder`, skips a parent whose order would
not change, and inverts to an `ops.setChildOrder` of the recorded orders.

`ops.setChildOrder({ orders, label?, prevOrders? })` writes each listed parent's whole child order (`ChildOrder`:
`parentId`, `ids`) and inverts to the orders it replaced. It is all or nothing: a parent that refuses its order
rolls back those already written and rethrows. `ops.moveToIndex({ ids, parentId, index, label?, prevPositions? })`
moves the ids that are `parentId`'s children to one block at `index`, keeping their order; an `index` of `Infinity`
is stored as `Number.MAX_SAFE_INTEGER` so it survives JSON.

## The box align and distribute measure

Both actions measure each node by the `drawnBoxes` dep (`drawnBoxes(deps, frame)`), and both read it the same
way:

- **The box is drawn, stroke included.** `<SceneCanvas>` sources the dep with `inkBoxes`, which measures each
  shape's ink with `drawnBoundsOf`; a stroke counts unless the `boundsIncludeStroke` dep is `false`
  (`<SceneCanvas geometry.boundsIncludeStroke>`; absent means `true`). A stroke sized in screen pixels is
  resolved at the view's scale. With no `drawnBoxes` dep, `poseBoxes` answers each node's pose box with no ink.
- **It is the axis-aligned box** (`DrawnBoxes.aabb`), so a turned member counts by the extent of its ink.
- **It is the document's**, not a preview: `inkBoxes` reads `documentOf(scene)`, so a gesture in flight does not
  move what a command measures.
- **The edge and the span are world.** Boxes are read in world and each member is translated there, then stored
  back in its own parent's frame (`moveEachOps`). A derived node moves through what it derives from.
- **The members are the operands less page structure, less each one another selected member moves** by holding
  it, carrying it in its frame, or being drawn from it (`independentItems`), whatever order they were selected in:
  moving that one too would move it twice. A derived node or a group selected with what it moves is one member.
- **Each commits through `commitTransform`**, so the `transformFollowers` dep finishes the batch, which lands as
  one undo entry. Nothing commits when the followers refuse it or it would write a locked node; `enabled`
  answers `NotApplicable` and `Locked` for those, and `NotApplicable` when nothing would move.

Both declare `eligible: { capability: 'selection.transform' }`, and both require `operands`, `scene`,
`applyOps`, `geometryProjection`, `poseDescriptor`, `view`, `boundsIncludeStroke`, `drawnBoxes`, and
`transformFollowers`; align also requires `pointer`.

## Align

| Action | `id` | Label | `AlignEdge` |
|---|---|---|---|
| `alignLeftAction` | `align.left` | Align Left | `'left'` |
| `alignCenterXAction` | `align.centerX` | Align Centers Horizontally | `'center-x'` |
| `alignRightAction` | `align.right` | Align Right | `'right'` |
| `alignTopAction` | `align.top` | Align Top | `'top'` |
| `alignCenterYAction` | `align.centerY` | Align Centers Vertically | `'center-y'` |
| `alignBottomAction` | `align.bottom` | Align Bottom | `'bottom'` |

| `AlignParams` field | Default | Meaning |
|---|---|---|
| `to` | `'union'` | `AlignReference`: what the members line up against. |
| `world` | the `pointer` dep | The point a `'pointer'` reference resolves to. A click that invokes the action supplies it. |

| `AlignReference` | Target box | Members needed |
|---|---|---|
| `'union'` | The union of the members' boxes. | 2 |
| `'pointer'` | A zero-size box at the click's `world` point, else the `pointer` dep's latest world point. | 1 |
| `{ x, y }` | A zero-size box at that world point. | 1 |
| `{ x, y, width, height }` | That world rect; a negative extent runs up or left from `x, y`. | 1 |
| `{ node }` | That node's drawn box. The key stays put: a member whose move would carry it, or its sources, is left where it is (`movesKey`). | 1 |

- **`alignTargetBounds(bounds, to, src)`** answers the target, or `null` when there is nothing to align: fewer
  than two members against the union, none at all, or a reference that names nothing now (no pointer, a missing
  node, a nonfinite value). `null` makes `enabled` answer `NotApplicable`.
- **`alignDeltaFor(b, u, edge)`** answers the `{ dx, dy }` that puts `b`'s edge or center on `u`'s. A move within
  rounding of zero at the magnitudes involved is answered as zero (`settleWithinRounding`), so aligning an aligned
  selection plans nothing and records no undo step.
- **`enabled`** answers `SelectionRequired` with nothing selected, then as above.

## Distribute

| Action | `id` | Label | Axis |
|---|---|---|---|
| `distributeHorizontalAction` | `distribute.horizontal` | Distribute Horizontally | `'x'` |
| `distributeVerticalAction` | `distribute.vertical` | Distribute Vertically | `'y'` |

`DistributeParams` has one field, `mode`, a `DistributeMode`, default `'centers'`:

| `DistributeMode` | Sorted by | What is made equal | What stays put |
|---|---|---|---|
| `'centers'` | center | The distance between consecutive centers. | The first and last by center. |
| `'gaps'` | min edge | The empty run between consecutive boxes. | The first and last to start; the far edge of the last need not be the selection's when boxes overlap. |

- **It needs three members.** With fewer (after page structure and members another one moves are dropped) it plans nothing;
  `enabled` answers `SelectionRequired` when fewer than three are selected, and `NotApplicable` past that.
- **A target within rounding of a box's start is its start**, so distributing a distributed selection plans no
  move.
- **In `'gaps'` a box overlap can refuse the whole plan.** When the shared gap would carry a box past the next,
  every box stays where it is, since spacing them would reorder them.

## The hooks { .react }

`useAlign(adapter, options?)` answers `{ align(edge, to?) }`, and `useDistribute(adapter, options?)` answers
`{ distribute(axis, mode?) }`. Each runs over an adapter rather than the action deps, measures and moves as the
actions do, and applies one batch through the adapter's `applyOps`, else `applyOpsTo` (`dispatchApplyBatch`). A
node in a singular frame, where no stored pose reaches the edge or the spacing, stays where it is.

`AlignAdapter<TPose>` and `DistributeAdapter<TPose>` have the same shape:

| Member | Meaning |
|---|---|
| `getSelection()` | The ids to arrange. |
| `getNode(id)` | The node, or `undefined` when it is not in the scene. A selected id that is gone is skipped, and a `{ node }` reference to one aligns nothing. |
| `getPose(id)` | The pose as stored, local to the node's parent. |
| `getParent(id)` | The node's container, `null` for a root. |
| `applyOps?(ops, label?)` | The commit. Absent, `applyOpsTo` applies the ops to the adapter. |

| Option | Hook | Default | Meaning |
|---|---|---|---|
| `geometry` | both | `RECT_POSE_DESCRIPTOR` | The `PoseDescriptor<TPose>` that reads bounds and translates poses. Pass `pathPoseDescriptor` for `Path` poses. |
| `label` | both | `'Align'`, `'Distribute'` | The history label. |
| `composition` | both | `IDENTITY_POSE_COMPOSITION` | How local poses fold to world. The default takes every pose as world; over a scene's adapter pass `scene.composition`. |
| `scene` | both | none | A `DrawnBoundsScene`. With it a stroked node is measured by its drawn box (`drawnAabbOf`); without it, by its pose box. Pass a `Scene` through `drawnBoundsScene` so a node with a derived path is boxed by its path. |
| `viewScale` | both | 1 | A function answering a number or a `Scale2`: the scale a screen-pixel stroke is resolved at. |
| `defaultMode` | `useDistribute` | `'centers'` | The mode when `distribute(axis)` names none. |

- **`align`'s `'pointer'` reads the surrounding `<PointerContextProvider>`**; the hook has no `world` param.
- **`distribute` does nothing below three items.**

## Swap

`swapAction` (`id` and label `swap`, `Swap`; action group `'swap'`; `tags: ['exchange', 'trade places']`) trades
the places of the two selected nodes as one undo step labeled `'Swap'`. It declares `eligible: { capability:
'selection.transform' }` and requires `operands`, `scene`, `applyOps`, `geometryProjection`, `poseDescriptor`,
`canSwap`, `canDropInto`, and `transformFollowers`.

- **Exactly two nodes**, page structure left out, that `swappable(scene, a, b, deps)` lets trade places. The rule,
  and the `canSwap` dep (`CanSwapDep`, `(a, b) => boolean`) that overrides its last step, are
  [§3.3](../03-the-scene/03-the-tree.md#swapping-two-nodes). Absent the dep, two nodes of one `kind` and one size
  swap.
- **`enabled`** answers `SelectionRequired` with nothing selected, `NotApplicable` when the pair is not two
  swappable nodes or `swapOps` refuses, then `NotApplicable` or `Locked` as the finished batch says.
- **It commits through `commitTransform`**, so the `transformFollowers` dep finishes the batch.

### `swapOps`

`swapOps(scene, a, b, deps?, label = 'Swap')` answers the ops that make `a` and `b` trade places, or `null`.
`deps` is a `Pick` of the `poseDescriptor` and `geometryProjection` deps. It does not ask `swappable`; callers do.

1. **Each moves onto the other's bounds**: `a` by the offset from its bounds' corner to `b`'s, `b` by the reverse,
   each carrying what is inside it (`moveEachOps`). Bounds are the pose descriptor's, not the drawn box.
2. **Each takes the other's place.** Under one parent, one `ops.setChildOrder` writes the two into each other's
   slots, and `ops.setLayer` trades their layers when those differ. Under two parents, each is reparented into the
   other's parent at the other's slot, first lifted out of its parent and given the new layer when the layers
   differ. Then each node, and through an envelope its children, gets a pose that keeps its new world place in the
   new parent's frame. A node with a derived pose is not rewritten.
3. **Followers come along.** A node following either one onto another page moves as `followerOpsFor` says.

- **Poses are read from the document** (`documentOf`), so a drag in flight over either node does not count as
  where it is.
- **`null`** when either node is missing, the two are one node, a pose would leave the double range, a node would
  land in a singular frame, or a follower cannot keep its place.

### Swap on drop

A move swaps on a drop when its binding's `swapOnDrop` param is `'dwell'` (default `'off'`;
[§6.2](02-transforming.md#options-and-params)), which runs the swap behavior with its defaults ahead of the layout,
page, and reparent drops ([§6.2](02-transforming.md#the-release)). `swapOnDrop(options?)` builds the same behavior
for a binding's `behaviors` list, for another wait or another target.

| `SwapOnDropOptions` field | Default | Meaning |
|---|---|---|
| `dwellMs` | `1000` | How long the pointer rests over a node before a release there swaps. |
| `targetAt(point, draggedId)` | the `nodeAtPoint` dep's hit outside the dragged nodes, or its first ancestor `swappable` allows | The node the dragged one would trade with at the world `point`, or `null`. An answer that is the dragged node or not swappable is dropped. |

- **Only a drag of one node swaps.** A drag of several never does, nor does an Alt-drag clone.
- **Resting arms it.** After `dwellMs` over one target, the preview slides that target into the dragged node's
  start place, outlines it (an overlay with role `'target'`), and shows the cursor glyph `'swap'` (fallback
  `'move'`). Moving off disarms it, and coming back starts the wait again. While armed, the target's own bounds
  hold it, since a hit-test there would miss the moved preview.
- **An armed swap preempts the drops.** The layout, page, and reparent drops show nothing while it is armed.
- **A release while armed** commits `swapOps` for the pair as the move's batch. When `swapOps` answers `null` or
  the ops would write a locked node, the release aborts and nothing commits.
- **Transform again forgets a swap**: what it moved was not the drag's delta.

## Read from

`packages/editing/src/actions/edit/group.ts`; `packages/editing/src/actions/reorder/reorder.ts`;
`packages/editing/src/actions/align/` (`action.tsx`, `align.ts`, `index.ts`);
`packages/editing/src/actions/distribute/` (`action.tsx`, `distribute.ts`, `plan.ts`, `index.ts`);
`packages/editing/src/actions/swap/` (`action.ts`, `swapOps.ts`); `packages/editing/src/actions/move/behaviors/swapOnDrop.ts`,
`move/sessionOf.ts`, and the swap lines of `move/session.ts`, `move/action.ts`, and `move/behaviors/`;
`packages/editing/src/actions/lockedWrites.ts`; `packages/editing/src/actionParamSchema.ts`;
`packages/editing/src/actionGroups.ts` and `groups.ts`; `packages/editing/src/presets/arrange.ts`, `edit.ts`, and
`composites.ts`; `packages/editing/src/presets.ts`, `engineStandardActions.ts`, and `index.ts`;
`packages/editing/package.json`; `packages/core/src/core/ops/reorder/` (`index.ts`, `algorithms.ts`,
`setChildOrder.ts`); `packages/core/src/core/ops/reparent.ts` and `slot.ts`; `packages/core/src/import-shims/ops.ts`;
`packages/core/src/interactions/actions/` (`canSwap.ts`, `groupSlot.ts`, `selectionSubtree.ts`, `drawnBoxes.ts`,
`moveNodes.ts`, `spatialReference.ts`, `settleWithinRounding.ts`, `defaultCommitAdapter.ts`,
`defaults/requiresOperands.ts`, `engineDeps.ts`, `runLifecycle.ts`); `packages/core/src/canvas/bounds/inkBoxes.ts`;
`packages/core/src/core/pages/pagePlacement.ts` (`groupingSite`); `packages/core/src/core/scene/nodeState/nodeGates.ts`;
`packages/core/src/core/applyOps.ts`; `packages/core/src/barrel/editingSeams.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: `finishTransformOps` and how the `transformFollowers`
dep finishes an arrange batch; `drawnBoundsOf` and `inkExtentsOf`, which decide how far a node's ink reaches;
`followerOpsFor`; and how a layout container answers a child order that reorder or swap writes.
