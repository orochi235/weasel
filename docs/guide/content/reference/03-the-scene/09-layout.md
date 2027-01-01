---
packages: [core, guides]
---

# 3.9 Layout

A **layout** is a container's policy for where its children go: a `LayoutStrategy` declared in the node's
`layout` field. The scene runs it after every live edit that changes the container's children, their order,
the container's size, or a child's pose, and records the poses it writes in the same undo entry as the edit.
The move action reads the same strategy to preview and commit a drag into or around the container. Core owns
the contract and the pass; `@weasel-js/guides` ships the strategies.

| Names | Import from |
|---|---|
| `LayoutStrategy`, `LayoutContainer`, `LayoutChild`, `ContainerBounds`, `LayoutArrival`, `LayoutDrop`, `LayoutDropMember`, `LayoutDragged`, `DropTarget`, `LayoutSnap`, `DropRegion`, `LayoutDropTargetMode`, `ReflowTransition`, `ReflowGlideOptions` | `@weasel-js/core`, and as types from `@weasel-js/core/engine` |
| `dropOpsFor`, `DropOpLabels` | `@weasel-js/core` |
| `LayoutFrame`, `LayoutMove`, `SceneArrivalHandler`, `SceneArrivalRefused`, `strategyView`, `StrategyView`, `sceneKeyOf` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `DropVerdict`, `DropRefusal`, `refusalOf`, `childVerdict`, `ChildReader`, `LayoutDep`, `CanDropIntoDep` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `SetLayoutArgs`, `LayoutRef` | `@weasel-js/core` |
| `setLayout` (the op) | `@weasel-js/core/ops` |
| `useAnimatedReflow`, `AnimatedReflow`, `ReflowTransitionOptions` | `@weasel-js/core` |
| `freeform`, `tileGrid`, `snapPoint`, `slots`, `rowSlots`, `gridSlots`, `ringSlots`, `pack`, `quadtree`, `sequenceLayout`, `createPerContainerStrategy`, `noSnap`, `nearestSnap`, `nearestWithin`, `containedThenNearest`, `cellThenNearest`, and their option types | `@weasel-js/guides` |

`@weasel-js/guides` has one import path, its root, and takes `@weasel-js/core`, `@weasel-js/geom`, and React
as peers. Nothing on this page needs React except `useAnimatedReflow` and the `<SceneCanvas reflowTransition>`
prop it feeds.

How a child's pose is stored in its container's frame, and which containers are frames, is
[§3.5](05-poses-and-frames.md). Clipping, copies, units, and scroll are
[§3.8](08-what-a-container-does-for-its-children.md); envelopes, whose pose follows their children rather
than the other way round, are [§3.7](07-derived-nodes.md). Undo entries and `batch` are
[§3.13](13-history-on-a-scene.md). Saving a scene, and the registry-key codec for function fields, is
[§3.19](19-saving-and-loading.md). Pages and the page run are
[§3.10](10-pages.md). A drag's previews are [§5.7](../05-input/07-ongoing-actions.md);
guides' other snap sources are [§5.18](../05-input/18-snapping.md); the move action is
[§6.2](../06-editing/02-transforming.md).

## `LayoutStrategy<TPose>`

The field is `layout?: LayoutStrategy<TPose>` on every node (`NodeBase`), so a mark that holds children can
carry one as a group does. `scene.layoutOf(id)` answers it, or `null`.

| Member | Required | Signature | Called by |
|---|---|---|---|
| `childPoses` | Yes | `(container, children) => Map<string, TPose>` | The layout pass, for the resting arrangement. |
| `fit` | No | `(container, children) => LayoutArrival` | The pass, in place of `childPoses` wherever it would call that. Returning `bounds` resizes the container. |
| `getDropTargets` | Yes | `(container, children, drop) => DropTarget[]` | The move action, each frame of a drag over the container. Every landing the whole drop could take. |
| `snap` | Yes | `LayoutSnap` | The move action: `snap.pickTarget(targets, lead.probe)` picks one of `getDropTargets`' answers, or `null`. |
| `reflowPoses` | Yes | `(container, children, drop, target) => Map<string, TPose>` | The move action, each frame, for the preview: every member's landing and each child that moves to make room. |
| `commitDrop` | Yes | `(container, children, drop, target) => Op[]` | The move action, on release. Pose ops only; `dropOpsFor` builds them from `reflowPoses`. |
| `arrive` | No | `(container, children, arrivals) => LayoutArrival | null | undefined` | The pass, for children that joined by any edit. `null` refuses the whole edit; `undefined` declines the call. |
| `depart` | No | `(container, children, departed) => LayoutArrival | undefined` | The pass, for children that left by any edit, which a drag out also runs each frame to show what the drop leaves behind. `undefined` declines the call. |
| `contains` | No | `(containerPose, point) => boolean` | The move action, to test whether a world point is in a container that is not a rectangle. Handed the world pose and world point, not the upright view. Absent, the container's box in its own upright frame, so a turned container holds what its drawn box covers. |
| `dropRegion` | No | `(container) => DropRegion | null` | The move action, choosing the drop container. A region replaces the body and `contains` as the hit area. It is authored from the top-left of the container's upright bounds. |
| `acceptsDrop` | No | `(container, drop) => boolean` | The move action, before any drop-target work. `false` passes the drag to the next container under it. |
| `contentExtent` | No | `(container, children) => ContainerBounds` | Core's container scroll (`scrollRange`), for the region a scrolled container's content covers, in the frame of `container.bounds`. Absent, the bounds. |
| `releaseDrop` | No | `(container, children, dragged) => Op[] | null` | The move action, when one of this container's own children is released outside every layout container, and on each move there, to show whether it leaves, so it must only compute an answer. |

- **Poses and bounds are world, seen upright.** Every member sees a turned container in its own frame,
  placed where its unturned box sits, with its children and anything dragged in or out taken into that frame.
  A strategy lays children out along the container's axes and never sees the turn. An upright container's
  strategy gets world poses unchanged.
- **`children` never includes a drop's members.** In `getDropTargets`, `reflowPoses`, and `commitDrop`,
  `children` is what stays put. A member whose `sourceContainerId` is this container came from it, so the
  container held `children.length` plus those members before the drag.
- **`commitDrop` does not reparent.** Reparenting the dragged nodes, and choosing which container takes the
  drop, belong to the move action, so no strategy can reparent differently. A drop committed here then
  reaches `arrive` too, so `arrive` leaves a child already where it belongs alone.
- **`arrive` sees the container as the edit left it,** arrivals included. Absent, `fit` or `childPoses` arranges
  the arrivals like any other change.
- **`depart` sees what stays, still where it was.** `children.length + departed.size` is how many the
  container held before.
- **`arrive` and `depart` can decline one call** by answering `undefined`: the pass then does what it does for a
  strategy without that member, so an edit that both removes and adds children is arranged once, over all of
  them, rather than for what stays and then again for everyone. A wrapper that serves many strategies
  (`createPerContainerStrategy`) declines for each one that has no hook of its own.
- **`releaseDrop`'s three answers.** Ops replace the free-space commit (put the child back in its slot, close
  the gap). An empty array changes nothing, which snaps the child home. `null`, and a strategy without the
  member, lets the drop stand where the pointer left it; outside the container's body, the child then leaves
  for the plain container under it or the top level.
- **A rejection can come from four places:** `acceptsDrop` answering `false`, `getDropTargets` offering
  nothing, `snap.pickTarget` answering `null`, and `arrive` answering `null`. Only the last reverts an edit
  that is not a drag. None carries a reason; [Drops](#drops) says where one comes from.

### The shapes it is called with

| Type | Fields |
|---|---|
| `LayoutContainer` | `id`, `bounds: ContainerBounds`, and optional `node`, the container's scene node, for a strategy that reads settings off it; `sceneKey`, which scene it is in (below); and `previousBounds`, the bounds its children were last arranged in, when a resize has changed them since. |
| `ContainerBounds` | geom's `Rect`: `x`, `y`, `width`, `height`, world units. |
| `LayoutChild<TPose>` | `id`, `pose`, and optional `node`. |
| `LayoutArrival<TPose>` | `poses: Map<string, TPose>`, poses to write (a child left out keeps its world pose), and optional `bounds`, the container's new bounds. Both are in the frame the strategy was handed, upright for a turned container. |
| `LayoutDragged<TPose>` | `id`, `originPose` (before the drag), `pose` (what the pointer proposes, before snapping), `sourceContainerId: string | null`, and optional `node`. |
| `LayoutDropMember<TPose>` | A `LayoutDragged` and `probe: { x, y }`, the point a snap reads this member at, in the space of a target's `origin` and `hitBounds`. |
| `LayoutDrop<TPose>` | `members`, every dragged child in drag order. The first leads: a target says where it lands and the snap picks at its probe. The rest land where the strategy puts them once the lead has. |
| `DropTarget<TPose>` | `pose`, where the lead lands; `origin: { x, y }`, the point distance snaps measure; optional `hitBounds: Rect`, a region a pointer inside counts as hitting; optional `meta`, private to the strategy. |
| `LayoutSnap<TPose>` | `pickTarget(targets, pointer) => DropTarget | null`. Separate from the strategy so one arrangement can take different snapping rules. |
| `DropRegion` | A `Path` (filled-region tested) or `(point) => boolean`, in the container's local frame: origin at the top left of its world bounds. |

`sceneKey` is an opaque object, the same for every container of one scene on every call, whoever hands the
strategy the container: the layout pass, the move action, or container scroll. A container's `id` is unique only
within its scene, so a strategy that keeps state per container keys it by both, and a `WeakMap` on the key lets
a scene's state go with the scene. `sceneKeyOf(scene)` answers it for code of your own that calls a strategy.

### `dropOpsFor`

```ts
function dropOpsFor<TPose>(
  children: ReadonlyArray<LayoutChild<TPose>>,
  drop: LayoutDrop<TPose>,
  poses: ReadonlyMap<string, TPose>,
  labels: { drop: string; shift: string },
  same?: (a: TPose, b: TPose) => boolean,
): Op[];
```

Builds a `commitDrop` answer from a `reflowPoses` map: a `setPose` op labeled `labels.shift` for each child
`poses` moves, then one labeled `labels.drop` for every member from `originPose` to its landing, in drag order.
A member `poses` leaves out lands at its `pose`. `same` decides that a child has not moved, and defaults to
structural equality.

## The layout pass

The pass runs inside the edit that triggers it, as one more op, so its writes land in that edit's undo entry,
inside an open `batch` or `applyBatch` as anywhere else. Undo, redo, and a restored history never run it: they
replay the arrangement that was decided the first time.

A container is handed to its strategy when a live edit:

| The edit | What the pass calls |
|---|---|
| Removes a child, or moves one out, and the strategy has `depart` | `depart`, with what stays. |
| Adds a child, or moves one in, and the strategy has `arrive` | `arrive`, after any `depart`. |
| Anything else: reorders the children, resizes the container, writes a child's pose, or adds or removes with neither hook, or with hooks that declined | `fit`, else `childPoses`, once. |
| Gives the container a layout (`setLayout`) | The same as the row above, under the new layout. |

- **A resized container is read against its old bounds.** A container resized since its children were last
  arranged, by the edit or by the pass arranging its parent, gets those bounds as `previousBounds`: a strategy reads
  which slot or cell each child holds against them and places it in `bounds`, so a resize re-spaces the children
  rather than reordering them. A container that is a frame took its children along, so its old box is put where it
  now sits. `slots` and `tileGrid` read their children this way.
- **Writing a child's pose rearranges its container.** `scene.setPose` on a child of a laid-out container
  runs the pass, so a strategy that puts children back puts that one back in the same step.
- **Moving a container without resizing it** writes only its own pose: its children ride its frame
  ([§3.5](05-poses-and-frames.md#what-a-frame-does-to-its-contents)).
- **A child already where the strategy puts it is not written,** so a pass that changes nothing writes
  nothing.
- **A child the pass moves takes its descendants along** (`carriedDescendants`), except those a frame already
  carries.
- **Nested layouts settle in the same edit.** A container the pass resizes is arranged again, and so is the
  laid-out parent of any node the pass resizes. Each container is arranged at most 16 times in one pass, so a
  pair that keep resizing each other stops.
- **Results are rebased.** Each pose a strategy returns is taken back to world and stored local to its
  parent's frame. A pose that cannot be stored, under a singular frame, is not written. A container whose own
  frame is singular is skipped.
- **A refusal reverts the edit.** When `arrive` answers `null`, or the pass would move a locked node, every change the edit made is taken back. A
  direct call (`scene.add`, `scene.move`, `batch`, `untracked`) then throws `SceneArrivalRefused`, whose
  `arrivals` map the refused ids by container and whose `containers` lists every container the edit changed.
  An op-driven edit (`applyBatch`, `history.applyOps`) does not throw; `applyBatch` answers `false`.
- **The pass runs only once a scene has a layout.** A scene that never declared one records what it did
  before.

### Hooking the pass

| Member or option | What it does |
|---|---|
| `scene.onReflow(listener)` | Hears the poses each live edit's pass wrote, after the edit lands, as `LayoutMove`s: `{ id, from, to }` in the node's stored frame. Never for undo or redo. Returns its remover. |
| `scene.setArrivalHandler(handler)` | Installs a `SceneArrivalHandler` that runs in place of the scene's own pass. `null` removes it. Returns a remover that does nothing once another handler has replaced this one. |
| `layoutFrame` option of `createScene` | A `LayoutFrame`: `bounds(pose)`, the container's bounds from its world pose (default the pose's `x`, `y`, `width`, `height`; a pose without them is not laid out), and `remap(pose, from, to)`, the pose resized for a layout that grows its container (default `to`'s fields written over the pose). |

A `SceneArrivalHandler` is `(arrivals, changed, departures, before) => ReadonlyMap<NodeId, TPose> | null`. `arrivals`
and `departures` map each container to the ids that joined or left it; `changed` names every container whose
children, order, or size changed, or one of whose children was posed; `before` holds each of those containers' stored
pose from when the edit first changed it. It returns poses in each node's stored
frame, or `null` to refuse.

`strategyView(pose, composition, measure, place)` answers the `StrategyView` the pass and the move action
hand a strategy: `upright`, `bounds`, `turned`, `toStrategy(p)`, and `toWorld(p)`. It answers `null` for a
container whose frame is singular.

## Drops

While a drag is over a laid-out container, the move action picks the container, asks it for targets, and
shows `reflowPoses` as previews: the siblings make room live, and the document is not written until release
([§5.7](../05-input/07-ongoing-actions.md)). On release it reparents the members, applies `commitDrop`, and
applies the source containers' reflow, as one entry. The `layout` dep (`LayoutDep`) is how it finds each
strategy: `getLayout(containerId)`, which `<SceneCanvas>` answers from `scene.layoutOf`, and an optional
`reflow` transition.

### Which container takes it

The move action's `layoutDropTarget` param, a `LayoutDropTargetMode`, picks among the containers that hold
the drop point:

| Mode | Wins |
|---|---|
| `'innermost'` (default) | The deepest container in the tree, whatever is painted over it; ties at one depth go to the one painted later. |
| `'topmost'` | The container painted last across the whole tree, so a shallow one drawn over a deep one wins. |
| `'region'` | Only containers whose strategy has a `dropRegion` and whose region holds the point; ties as for `'innermost'`. |

A container the dragging view does not paint takes no layout drop, nor does a page or the page run.

### Refusing with a reason

Whether a container may take nodes at all is a `DropVerdict`, separate from the strategy:

```ts
interface DropRefusal { refuse: string }
type DropVerdict = boolean | DropRefusal;
```

`true` lands, `false` is a silent no, and a `DropRefusal` is a no the user is told: a drag over it draws the
target refused with the reason beside the pointer, and a release there lands nothing. `refusalOf(verdict)`
answers the reason, or `null`.

- **`canDropInto`** is the dep that answers it: `(parent, ids, leaving?, arriving?) => DropVerdict` ([§3.3](03-the-tree.md#dropping-into-a-parent)). On `false` the layout drop
  treats the container as if it were not there. Absent, a group takes any drop and a mark takes none.
- **`childVerdict(scene, parent, ids, canDropInto)`** is the one rule for drop, insert, and paste. A locked
  parent, a hidden one, and one whose frame is singular take nothing. The page run and pages apply their own
  follower rule ([§3.10](10-pages.md)). Then `canDropInto` decides when present.
- **A strategy cannot give a reason.** Its rejections (`acceptsDrop`, no targets, no pick, `arrive` returning
  `null`) are silent.

### Animating the reflow

A `ReflowTransition` carries displaced siblings to their places over time instead of in one frame. It writes
pose overrides, never the document.

| Member | Does |
|---|---|
| `glide(id, pose, opts?)` | Moves what `id` shows toward `pose`, in its stored frame. A running glide is retargeted; the pose it already heads for changes nothing. `opts.from` starts over from that pose. |
| `settle(id, opts?)` | Glides `id` onto its document pose, then stops overriding it. Without `from`, only a node it is already moving. |
| `stop(id)` | Stops overriding `id` at once. |
| `poseOf(id)` | What `id` is being shown at, or `undefined`. |

`useAnimatedReflow(scene, animator, opts)` builds one on the animator; pass it to
`<SceneCanvas reflowTransition>`, which covers a drag's reflow and every one the scene records. `opts` takes
`ms` (default 200, 0 under `prefers-reduced-motion`), `easing`, `spring`, `geometry`, and `label` (default
`'reflow'`); `null` or `false` turns it off. Absent, reflowed siblings snap.

## Strategies in `guides`

| Factory | Arrangement | Drop | Edits | Default `snap` |
|---|---|---|---|---|
| `freeform(opts?)` | Each child stays where it is stored. | No targets. | No `arrive` or `depart`. | `noSnap()` |
| `tileGrid(opts)` | One child per cell of `cols × rows`. | From inside, swaps with the child in the cell; from outside, only free cells. | Arrivals take their own cell or the nearest free one; a departure closes every gap. | `cellThenNearest()` |
| `snapPoint(opts)` | Children stay where they are. | Fixed points by `pattern`; each member snaps on its own, so two can share a point. | None. | `nearestWithin({ tolerance })` |
| `slots(opts)` | A sequence of slots from an `Arrangement`, re-spaced by the child count. | Inserts at a slot and shifts the rest; from outside, one slot more than held. | Arrivals go in at the slot nearest where they were put; departures close the gap. | `nearestSnap()` |
| `pack(opts?)` | Shelves, left to right at each child's size, wrapping at the width. | Inserts at the nearest index; everything after reflows. | As `slots`; a departure that cannot reshelve slides each shelf left instead. | `nearestSnap()` |
| `quadtree(opts?)` | Each child holds the smallest quartered cell that fits it. | Free cells of the lead's size. | Arrivals with no free cell of their size are refused; residents never move to make room. | `containedThenNearest()` |

`TPose` is unconstrained except for `snapPoint`, which needs `x` and `y`. Every default that maps a cell or
slot to a pose writes the box fields over the dragged pose and keeps the rest.

| Options | Field | Default | Meaning |
|---|---|---|---|
| `TileGridOptions` | `cols`, `rows` | required | Rounded down. Under one, or not finite, the grid has no cells: it moves nobody, offers nothing, and refuses every arrival. |
| | `gap` | 0 | World units between cells. |
| | `flow` | `'row'` | `'row'` or `'column'`: fill order, and the direction an overflowing grid runs on in. |
| | `overflow` | `'reject'` | `'reject'` refuses past `cols × rows` by any route; `'grow'` adds a line and grows the container, and gives it back when it empties; `'scroll'` keeps the size and runs on past the last line, reported by `contentExtent`. |
| | `cellToPose(cell, dragged)` | box over pose | The pose a child takes in a cell. |
| | `centerOf(pose)` | box center | The point deciding which cell a child occupies. |
| `SnapPointOptions` | `pattern` | required | `'corners'`, `'edges'` (midpoints), `'center'`, or `'grid'`. The child's top left lands on the point. |
| | `gridSpacing` | 50 | For `'grid'`. Not a positive finite number offers no points. Past 129 × 129, only those around the probe. |
| | `tolerance` | `Infinity` | For the default snap. |
| `SlotsOptions` | `arrangement` | required | `(bounds, count) => Slot[]`. Fewer slots than `count` refuses too, but see `capacity`. |
| | `capacity` | `Infinity` | The most children it holds; past it, any route is refused. A container already over it (a file saved before the cap) keeps its order, read off the uncapped arrangement. |
| | `slotToPose(slot, pose)` | centers on slot | Must put the `centerOf` point on the slot, or the child reads as in another slot next time. |
| | `centerOf(pose)` | box center | The point deciding which slot a child sits in. |
| `PackOptions` | `gap` | 0 | Between neighbors and between shelves. |
| | `overflow` | `'reject'` | `'reject'`, `'grow'` (height follows content, not below `minHeight`), or `'scroll'`. A child wider than the container is refused. |
| | `minHeight` | 0 | For `'grow'`. |
| | `rectOf(pose)`, `moveTo(pose, at)` | the pose's box; writes `x`, `y` | How a child is measured and moved. |
| `QuadtreeOptions` | `maxDepth` | 4 | Quarterings, rounded down and held to 0 to 7; `NaN` gives 4. |
| | `sizeOf(pose)` | larger of `width`, `height` | What a cell's shorter side must reach. |
| | `cellToPose`, `centerOf` | centers the child in the cell; box center | As for `tileGrid`. |

Each strategy takes `snap` too. `quadtree` answers a `QuadtreeStrategy`, which adds
`cells(container, children)`: each child's `QuadtreeCell` (`id`, `depth`, `rect`), largest first.

### Arrangements for `slots`

| Factory | Options | Slots |
|---|---|---|
| `rowSlots(opts?)` | `axis` (`'x'`), `pitch` (the length divided evenly) | A line centered across the container. |
| `gridSlots(opts)` | `cols` (required, rounded down), `rows` (1) | Cell centers, row by row, adding a row when the last fills; rows always divide the height. |
| `ringSlots(opts?)` | `start` (−π/2, the top on a y-down canvas), `sweep` (a full turn), `inset` (0) | Around the ellipse inscribed in the container. Each `Slot` carries `angle`, facing outward, which the default `slotToPose` ignores. |

A count that is not finite gets no slots. `sequenceLayout(sequencer)` is the shared machinery under `slots`
and `pack`: a `Sequencer` supplies `order`, `place` (or `null` when the container cannot hold them),
optional `resize`, `centerOf`, `snap`, and `labels`.

### `createPerContainerStrategy`

```ts
function createPerContainerStrategy<TPose>(
  factory: (container: LayoutContainer) => LayoutStrategy<TPose>,
  opts: { snap: LayoutSnap<TPose>; contains?: LayoutStrategy<TPose>['contains']; max?: number },
): LayoutStrategy<TPose> & { forget(containerId: string, sceneKey?: object): void };
```

One strategy value that keeps state per container: `factory` runs once for each container asked about, and
what it builds serves that container from then on. `snap` and `contains` are shared because they are read
with no container in hand. `max` (default 256, `Infinity` for no bound) caps how many are kept, dropping the
one used longest ago; `NaN` or a negative throws a `RangeError`. A container is told apart by its `sceneKey` and
its `id`, so one value declared in two scenes builds a strategy for each scene's `tray`. `forget(id, sceneKey)`
drops one container's built strategy, and `forget(id)` that id's in every scene. A member the built strategy
leaves out behaves as its absence would.

### Drop-target pickers

| Factory | Picks |
|---|---|
| `noSnap()` | Nothing: every drop is rejected. |
| `nearestSnap()` | The target whose `origin` is nearest the pointer, however far. |
| `nearestWithin({ tolerance })` | The nearest, only within `tolerance` world units. A negative or `NaN` tolerance rejects every drop. Read once. |
| `containedThenNearest()` | The first target whose `hitBounds` holds the pointer (half-open), else the nearest. Emit narrower targets first. |
| `cellThenNearest()` | As above, also testing `meta.cellRect`. `tileGrid`'s default. |

## Swapping a layout

```ts
scene.setLayout(id: NodeId, layout: LayoutStrategy<TPose> | string | null): void;
```

Gives container `id` a different layout, or none with `null`, and rearranges its children under the new one,
as one undo step. A string is a key in the scene registry's `layout` table.

- **Throws** for a key the registry does not hold, for an id the scene does not hold, and on a locked node.
- **Setting the layout the container has records nothing.**
- **`null` leaves the children where they are.**
- **A registered layout is recorded by its key,** so a serialized history restores it. An unregistered one
  lives only as long as the session.
- **The op.** `setLayout({ id, from, to, label?, coalesceKey? })` from `@weasel-js/core/ops` (`SetLayoutArgs`,
  each side a `LayoutRef`) inverts back to `from`. Applied through a scene adapter, the arrangement lands in
  the same entry. An op that must survive a persisted history names its layouts by key.

**In a saved scene** a node's layout is its `layoutKey`, looked up in the `layout` table of the `registry`
option. `toJSON` throws on a node whose layout has no key. Loading a key the registry lacks warns and restores
the node without its layout ([§3.19](19-saving-and-loading.md)).

## Read from

`packages/core/src/layout/types.ts`, `dropOps.ts`, and `index.ts`; `packages/core/src/core/scene/`:
`layoutPass.ts`, `layoutTypes.ts`, `layoutWriters.ts`, `strategyView.ts`, `arrivalWindow.ts`,
`arrivalTypes.ts`, `arrivals.ts`, `fieldEdits.ts` (`setPose`, `setLayout`), `kitOps.ts` (`kit:setLayout`),
`types.ts`, `nodeTypes.ts`, `scene.ts`, `useSceneOptions.ts`, `poseWrites.ts`, `sceneRegistry.ts`,
`serializedTypes.ts`, `serialization.ts`, `nodeFnFields.ts`, and the tests `layoutPass.carry.test.ts`,
`layoutPass.frame.test.ts`, `layoutPass.resize.test.ts`, and `scene.layout.test.ts`;
`packages/core/src/core/ops/setLayout.ts`; `packages/core/src/interactions/actions/previews/dropVerdict.ts`,
`layoutDeps.ts`, `admitsChild.ts`, and `defaults/containerScroll.ts`; `packages/core/src/animation/reflow.ts`;
`packages/core/src/canvas/SceneCanvas/props.ts`; `packages/core/src/barrel/*.ts`, `import-shims/engine.ts`,
and `import-shims/ops.ts`; `packages/guides/src/index.ts`, `layout/perContainer.ts`, `layout/snaps.ts`, and
`layout/strategies/` (`index.ts`, `freeform.ts`, `tileGrid.ts`, `snapPoint.ts`, `slots.ts`,
`arrangements.ts`, `pack.ts`, `quadtree.ts`, `sequence.ts`); and in `packages/editing/src/actions/move/`,
`behaviors/layoutDrop.ts`, `layout/container.ts`, `layout/dropPass.ts`, `layout/exits.ts`,
`commit/layoutDrop.ts`, `commit/layoutRelease.ts`, and `session.ts` for who calls each member (2026-12-12).

Not yet covered here, and still to be read from the source: how `tileGrid` picks cells for the followers of a
multi-member drop (`tileCells.ts`, `tileDrop.ts`, `followers.ts`); `sequenceLayout`'s arrival order
(`arrivals.ts`); how the move action glides released members home (`layout/glide.ts`); `createReflowTransition`
and the `over` and `dispose` members of `AnimatedReflow`; and the adapter's `setLayoutPose` write that
`layoutWriterOf` answers.
