---
packages: [core, editing]
---

# 5.8 Behaviors

A **behavior** is a composable extension to an ongoing action ([§5.7](07-ongoing-actions.md)): an object of
optional hooks the action calls as its gesture opens, moves, and closes. Each frame a behavior may reshape what the
action proposes (a translation, a box, an angle, two points); on release it may claim the commit with ops of its
own, abort it, or leave it to the action. A binding hands an action its behaviors in `opts.behaviors`
([§5.5](05-bindings.md#options)), which routing carries as an opaque array; each action that takes behaviors
reads the array, types it, and runs it. Resize is the exception: it reads its constraints from the `resizePolicy`
dep.

`ActionBehavior`, the per-action aliases (`MoveBehavior`, `BoundsConstraint`, `RotateBehavior`,
`InsertBehavior`, `LassoSelectBehavior`, `CloneBehavior`), their proposed, result, and end types,
`GestureContext`, `ResizeOptions`, `RotateOptions`, `MoveOptions`, `RunLifecycleOptions`, the `momentum` move
behavior, and the helpers an action runs its behaviors with (`runBehaviorStart`, `reduceBehaviorEnd`, and the
rest) come from `@weasel-js/core`'s root. The behavior and context types, `RunLifecycleOptions`, and those helpers
are on its `@weasel-js/core/engine` subpath too; the three options types and `momentum` are not.
The scratch helpers (`scratchKey`, `getScratch`, `setScratch`, `deleteScratch`) are `@weasel-js/routing`'s,
re-exported by core's root. The built-in behaviors (`clampMove`, `snapBackOrDelete`, `snapToContainer`,
`swapOnDrop`, `clampMinSize`, `selectFromLasso`) and the actions that run them come from `@weasel-js/editing`'s
root. A behavior is plain data and functions and needs no React; core and editing both take React (`>=18`) as a
required peer, and the places that wire behaviors into a canvas (`useResizePolicyDepSource`, `useLassoTool`,
`<SceneCanvas selectTool>`) are React.

The handle a behavior runs inside, its previews, and the one-commit rule are [§5.7](07-ongoing-actions.md); the
`behaviors` binding option, [§5.5](05-bindings.md#options); actions, [§5.3](03-actions.md); deps,
[§5.4](04-deps-dependencies.md). Snapping, which runs before every behavior, is
[§5.18](18-snapping.md). The drops the move action adds as behaviors of its own are layout
drops ([§3.9](../03-the-scene/09-layout.md)), page drops ([§3.10](../03-the-scene/10-pages.md)), and
reparenting and swap ([§3.8](../03-the-scene/08-what-a-container-does-for-its-children.md)). The actions
themselves are Part 6: move, clone, resize, and rotate in [§6.2](../06-editing/02-transforming.md),
lasso selection in [§6.1](../06-editing/01-selecting.md), insert in
[§6.6](../06-editing/06-making-shapes.md). Undo entries are [§3.13](../03-the-scene/13-history-on-a-scene.md).

## `ActionBehavior`

`ActionBehavior<TPose, TProposed, TMoveResult, TEnd extends BehaviorEnd = BehaviorEnd, TCtx = GestureContextBase<TPose>>`
is the base every per-action alias pins. `TCtx` is the context every hook receives, which each action fills in with
what its gesture has ("Contexts", below). Every member is optional.

| Member | Shape | Called |
|---|---|---|
| `onStart` | `(ctx) => void` | Once, as the gesture opens, in array order. |
| `onMove` | `(ctx, proposed: TProposed) => TMoveResult | void` | Each frame, in array order. Each sees what the ones before it made of `proposed`. |
| `onEnd` | `(ctx, end: TEnd) => Op[] | null | void` | On a commit, for every behavior, in array order. |
| `onCancel` | `(ctx) => void` | Instead of `onEnd` when the gesture closes without a commit (Escape, `pointercancel`). |
| `onSettled` | `(ctx, committed: boolean) => void` | Once, for every behavior the gesture started (each one before any whose `onStart` threw, with or without an `onStart` of its own), after the commit's ops applied or the cancel ran, and after the preview overrides are dropped. |
| `defaultTransient` | `boolean` | Read at start by move, resize, rotate, and insert ("Transient commits"). |

**`onEnd` decides the commit.** Every behavior's `onEnd` runs, and the first answer that is not `undefined` wins:

| `onEnd` returns | Means |
|---|---|
| `Op[]` | Commit these in place of the action's own commit. An empty array claims the commit and writes nothing. |
| `null` | Abort: nothing commits. |
| `undefined` | Defer to the behaviors after it, and with none answering, to the action's own commit. |

`BehaviorEnd` is `{ answered: boolean }`: `true` when the commit is already decided, so this one's answer is
ignored: an earlier behavior answered or threw, or the action claimed the commit before any behavior ran
(`runBehaviorEnd`), in which case even the first behavior is told `true`. A behavior holding state outside the gesture (published guides, a timer) still releases it in `onEnd`
when `answered` is true; one that acts on the scene from `onEnd` (starts an animation, applies ops) only cleans up
then.

**`onSettled`'s `committed`** is `false` when the gesture was canceled, aborted by a behavior, released with
nothing to commit, or refused by a lock its ops met or a container they dropped something into, and `true` when the action or a
behavior made the commit, a behavior claiming it with no ops included. An empty insert claim restores the previous selection
and settles with `false`. For move, resize, and rotate it is the value
`onRunEnd` receives.

Rules that bite:

- **Array order is the only order.** There is no priority field: a behavior that must have the last word on the
  translation goes last, and one whose commit should preempt another's goes before it.
- **A throw does not skip the rest.** A throwing `onEnd`, `onCancel`, or `onSettled` lets every other behavior's
  hook run; the first error is rethrown after, and a throw from `onEnd` means nothing commits (the later behaviors
  are told `answered: true`). A throwing `onStart` cancels and settles (`committed: false`) the behaviors already
  started, then rethrows: no handle exists yet to close them.
- **The context is reused.** An action builds one context per gesture and updates it in place each frame;
  hold on to nothing from it past the gesture.

### Contexts

Each action hands its behaviors a context of its own: what its gesture has, over the fields every action shares.

`GestureContextBase<TPose>`, the shared fields:

| Field | Shape | Meaning |
|---|---|---|
| `snap` | `SnapTarget<TPose> | null` | The container slot a move or clone behavior announced (`{ parentId, slotPose, metadata? }`), not the `snap` dep's answer. `null` for the other actions. |
| `modifiers` | `ModifierState` | Modifiers held this frame. |
| `pointer` | `PointerState` | `worldX`, `worldY`, and `clientX`, `clientY` when the event carried them. |
| `view` | `View | null` | The camera of the view the input landed in, current this frame; under a parallax plane, the plane's. `null` where no view answered, and a screen-pixel length then reads as one world unit. |
| `plane` | `PlaneMap | null` (optional) | How the camera's world maps into the world the poses are in, under a parallax plane. |
| `kitSettings` | `KitSettingsStore | null` (optional) | The canvas's kit settings, for a reach or threshold read when it is used. |
| `scratch` | `Record<string, unknown>` | Per-gesture store, fresh at every gesture start. |

| Context | Action | Adds |
|---|---|---|
| `GestureContext<TPose, TNode extends { id: string } = { id: string }>` | move, clone, rotate | A pose per dragged id (below). |
| `ResizeGestureContext<TPose extends Bounds = Bounds>` | resize | The one box the resize shapes ("Resize"). |
| `InsertGestureContext<TPose>` | insert | The drag's two points, and an adapter only when there is a scene ("Insert"). |
| `LassoSelectGestureContext` | lassoSelect | The start and live pose, and an adapter over the `lassoSelect` dep ("Lasso"). |

`GestureContext` adds:

| Field | Shape | Meaning |
|---|---|---|
| `draggedIds` | `readonly string[]` | The ids the gesture edits. |
| `origin` | `Map<string, TPose>` | Each id's pose at the start. A move's is as the node stores it; a clone's and a rotate's are already in world, in the plane the gesture is measured in. |
| `current` | `Map<string, TPose>` | Each id's pose where the behaviors before this one leave it, in the same frame as `origin` ("Move"). |
| `frames` | `GestureFrames<TPose>` (optional) | Frame math over the scene: `world`, `toWorld`, `toLocal`, `toLocalUnder`, `planeOf`, `acrossLayers`, `drawnBounds`. Set by move, rotate, and clone. |
| `offset` | `(from, to) => { dx, dy }` (optional) | The translation carrying one pose's bounds onto another's. Set by move and clone. |
| `followerOps` | `(landed, label?) => Op[] | null` (optional) | Ops moving the followers whose page changes when each id in `landed` is reparented under its value; `null` when a follower would land in a singular frame, and the behavior then refuses its commit. Set by move. |
| `admits` | `(parentId) => boolean` (optional) | Whether that container takes what the gesture would put in it, by `childVerdict` as the scene and `canDropInto` stand now. Set by move and clone. |
| `adapter` | `MoveAdapter<TNode, TPose>` | Reads the scene (`getNode`, `getParent`, `getChildren`, `getPose`, …). |
| `refresh` | `() => void` (optional) | Run the frame again at the pointer's last place and show it, for an answer that changed with no input (a dwell elapsing). Set by move and clone; a no-op before the first move. |

### Scratch

Two behaviors sharing a scratch key silently clobber each other, so namespace the key by behavior name
(`'behaviorName'`, `'behaviorName.field'`). Typed keys come from routing:

| Function | Does |
|---|---|
| `scratchKey<T>(name)` | A `ScratchKey<T>`, which is `{ name }` at runtime. Two keys with one name are one slot; the type is a compile-time contract only. |
| `getScratch(store, key)` | The slot's value, `undefined` when unset. |
| `setScratch(store, key, value)` | Overwrites the slot. |
| `deleteScratch(store, key)` | Removes it; `true` if it was set. |

A factory building several behaviors that each keep state should give each its own key: `snapToContainer` and
`swapOnDrop` number theirs per instance, so two on one binding never share a dwell timer.

## Typed per action

| Alias | Action | Context | `proposed` | `onMove` may return | `onEnd` is told | Where its behaviors come from |
|---|---|---|---|---|---|---|
| `MoveBehavior<TPose>` | `move` | `GestureContext<TPose>` | `GroupTransform` | `BehaviorResult<TPose>` | `MoveEnd` | The binding's `opts.behaviors`; `MoveOptions.behaviors` (`<SceneCanvas selectTool.move>`, `selectionMoveBindings`); a `FeaturePreset`'s `moveBehaviors`, after the select tool's own. |
| `CloneBehavior<TPose>` | `clone` | `GestureContext<TPose>` | `GroupTransform` | `CloneBehaviorResult<TPose>` | `CloneEnd<TPose>` | The binding's `opts.behaviors`. The select tool's Alt-drag bindings take each move behavior's `clone` member. |
| `BoundsConstraint<TPose extends Bounds>` | `resize` | `ResizeGestureContext<TPose>` | `ResizeProposed<TPose>` | `ResizeMoveResult<TPose>` | `BehaviorEnd` | The `resizePolicy` dep's `constraints`: `ResizeOptions.behaviors` (`<SceneCanvas selectTool.resize>`, through `resizePolicyOptions`), a `FeaturePreset`'s `resizeBehaviors` after it, or `useResizePolicyDepSource({ constraints })`. Not the binding. |
| `RotateBehavior<TPose>` | `rotate` | `GestureContext<TPose>` | `RotateProposed<TPose>` | `RotateMoveResult<TPose>` | `BehaviorEnd` | The binding's `opts.behaviors`; `RotateOptions.behaviors` (`<SceneCanvas selectTool.rotate>`, `selectionRotateBindings`). |
| `InsertBehavior<TPose>` | `insert` | `InsertGestureContext<TPose>` | `InsertProposed<TPose>` | `InsertMoveResult` | `BehaviorEnd` | The binding's `opts.behaviors`; a drag-to-insert tool's `InsertToolOptions.behaviors` (`<SceneCanvas toolOptions.insert>`, `insertBindingBehaviors`). |
| `LassoSelectBehavior` | `lassoSelect` | `LassoSelectGestureContext` | `LassoSelectProposed` | nothing | `BehaviorEnd` | The binding's `opts.behaviors`; `UseLassoSelectOptions.behaviors` (`useLassoTool`). |

`ResizeOptions.behaviors`, the `resizePolicy` dep's `constraints` and `useResizePolicyDepSource`'s are
`BoundsConstraint<Bounds>` whatever the pose: a resize hands each constraint the box it shapes, never a node's stored
pose, which a group or a shared box does not have. `RotateOptions.behaviors` is typed `never` for a `TPose` without a
numeric `rotation` (`RotatedPose`).

### Move

`GroupTransform` is `{ kind: 'translate'; dx; dy }`, applied identically to every dragged id so a multi-selection
cannot drift apart. A move behavior's `onMove` may return a `BehaviorResult<TPose>`:

| Field | Folded how |
|---|---|
| `transform` | Replaces the proposed translation; the next behavior sees it, and an id an earlier one posed moves by the difference. |
| `poses` | Poses by id, each in its node's stored frame. A dragged id stands there in place of the translation, with what follows it, for the behaviors after, the preview, and the default commit; a descendant a moving frame carries ignores it. Any other id is shown there this frame only, and committing it is the behavior's job. A later behavior's pose for an id replaces an earlier one's. |
| `opaque` | Ids painted at full opacity rather than as a ghost; added to the others'. |
| `snap` | Sets `ctx.snap`; `null` withdraws it. |
| `overlays` | `OngoingOverlay`s painted beside the drag; added to the others'. |
| `cursor` | The drag's cursor this frame; a later behavior's replaces an earlier one's. |

`MoveEnd` adds two fields to `answered`:

- `translateOps(ids)`: the action's default commit for the dragged roots in `ids` and the descendants that
  follow them, where the drag shows each. A behavior that claims the commit but places only some nodes returns these beside its own ops. An
  id that is not a dragged root is ignored.
- `pointer`: where the pointer was let go, in world; the last move's without one on the release. `ctx.pointer`
  holds the last evaluated frame's pointer, including the release frame when one runs.

`MoveBehavior` also has `clone?: CloneBehavior<TPose>`, what the behavior does on an Alt-drag clone. A move
behavior without one does not run on a clone.

Rules that bite:

- **`ctx.current` during `onMove`** holds each id where the behaviors before this one leave it: at the `proposed`
  translation, or at the pose one of them gave it through `poses`. Clone and rotate fill it the same way. During
  `onEnd` it holds each id where the shaped gesture leaves it, which is where the default commit puts it. A behavior
  that measures the drag (`clampMove`, `snapBackOrDelete`) reads it rather than adding `proposed` to `origin`.
- **The action appends its own behaviors** after the binding's, in this order: a swap (run when the `swapOnDrop`
  param is `'dwell'`), a layout drop (when the `layout` dep is present), a page drop (in a paged scene), and
  reparent-on-drop. A binding's behavior that answers `onEnd` therefore preempts every drop. None of the four is
  exported.
- **A press that never moved** cancels its behaviors (`onCancel`) rather than asking them to commit. A release
  after a move runs one more frame at the release point first, the pointer still or not, so every behavior judges
  the same point against the scene and constraints as they are then.

### Clone

`CloneBehavior<TPose>` is told the originals: the selected roots as `draggedIds`, with `origin` and `current`
holding the world pose of each node a copy is placed from. `CloneBehaviorResult<TPose>` is
`Pick<BehaviorResult<TPose>, 'transform' | 'poses' | 'snap'>`, its `poses` keyed by the original's id. `CloneEnd<TPose>` adds `copyOps({ parentId, poses })`: the
ops that make the copies, select them, and put each copied root under `parentId` at its pose in `poses`, or where
the drag left it. Supply poses in the destination layer’s world plane. Convert poses from `ctx.origin` or
`ctx.current` when the destination and edited layers have different parallax. The helper returns `null` when
a copy would land in a singular frame. A behavior claims the commit with
these to drop the copies into a container. The clone's commit is labeled `'Clone'` and is never transient.

### Resize

`ResizeProposed<TPose>` is `{ pose, anchor: ResizeAnchor, aspect? }`; `aspect` is true while `snap.constrain`
(Shift) holds the box to its starting aspect, so a constraint that reshapes the box keeps the aspect too.
`ResizeMoveResult<TPose>` is `{ pose? }`, which replaces the box's `x`, `y`, `width`, and `height`.

- Constraints see the box as drawn (stroke included), in the frame it is drawn in, with its `rotation` and
  `transform`; the stroke's width comes back off what they leave.
- The written nodes' own minimum sizes are a floor under every constraint, and the scene's output grid shapes the
  poses after the snap and the constraints.
- The context holds one box for the whole selection, not a pose per id: `ctx.startBox` is the box at the start
  (a lone target's bounds in the frame it is drawn in, or the box around every target, outset by the stroke), and
  `ctx.currentBox` the box the last frame landed, after the constraints. `draggedIds` is the selection.
- `ctx.frames` and `ctx.adapter` read the nodes' stored poses, not boxes.
- `createResizeAction({ commit })` runs `commit` in place of the scene commit, after every constraint's `onEnd`,
  which is told `answered: true` and whose answer is ignored. It is not run when a node the resize poses was locked
  during the drag.

### Rotate

`RotateProposed<TPose>` is `{ pose, rotation }`, the angle in radians. `RotateMoveResult<TPose>` is
`{ pose?, rotation? }`: a pose whose rotation the selection turns to, or the angle itself, which wins over `pose`.
`onMove` sees the first rotated node's turned pose, after the snap session has snapped the angle, and what it
returns sets the rotation for the whole selection. `origin` and `current` hold world poses in the plane the
pointer's angle is read in, so a rotate behavior does not pass them through `frames.toWorld`.

### Insert

The node has no id until the commit, so the context holds the drag's points rather than a pose per id:
`ctx.start` and `ctx.current`, both `InsertPoint` in world. `ctx.adapter` reads the scene, and is absent when the
insert runs with no scene (the `insert` dep minting the node itself), so a behavior checks for it before reading.
`InsertProposed<TPose>` is `{ start, current, bounds, pose }`, both points
`InsertPoint` (`{ x, y }`) in world; `InsertMoveResult` is `{ start?, current? }`, and bounds and pose are derived
from the points each frame.

- An `onStart` may move the start by assigning `ctx.start`, unless a snap target in range holds it.
- A point a snap target holds is not moved by a behavior's `onMove`.
- An `Op[]` from `onEnd` commits in place of the insert, the selection's clear included; an empty one
  restores the previous selection and settles with `false`. A drag a behavior answered does not replay as the last operation.

### Lasso

`LassoSelectProposed` is `{ vertices, shiftHeld }`; `onMove` returns nothing. The start pose is
`ctx.start`, a `LassoSelectPose` (`{ worldX, worldY, shiftHeld }`, Shift as held at the start).
The live vertex array is in scratch under `'lassoSelect.vertices'`, and the adapter answers `getSelection`,
`hitTestLasso`, `hitTestArea`, and `applyOps` from the `lassoSelect` dep. The lasso is always transient, a
behavior's ops included.

## Built in

| Name | Package | Type | Does |
|---|---|---|---|
| `clampMove(opts)` | editing | `MoveBehavior` | Clamps the translation so every dragged node's box stays inside `bounds` where the drag shows it, a slot `snapToContainer` gave it included. Applies to preview and commit alike, and to a clone's copies. Put it last. |
| `snapBackOrDelete(args)` | editing | `MoveBehavior` | A release within `radius` of the start aborts; one outside it aborts too or deletes, per `onFreeRelease`. Defers when `ctx.snap` is set. |
| `snapToContainer(args)` | editing | `MoveBehavior` | Drops the dragged nodes into a container the pointer rests over for `dwellMs`, each into the slot `findTarget` answers. |
| `swapOnDrop(options?)` | editing | `MoveBehavior` | Resting one dragged node over a node it may trade places with arms a swap; a release while armed trades them. |
| `momentum(opts)` | core | `MoveBehavior` | A release faster than `threshold` coasts on, slowing by `friction`, and records as one transform once at rest. |
| `clampMinSize(args)` | editing | `BoundsConstraint` | Stops a box shrinking past a minimum. |
| `selectFromLasso(opts?)` | editing | `LassoSelectBehavior` | Sets the selection from the polygon's hits. |

### `clampMove`

| `ClampMoveOptions<TPose>` | Default | Meaning |
|---|---|---|
| `bounds` | required | A world `FramedRect`, or a function read each frame for one that changes. Its `rotation` and `transform` turn it. |
| `poseDescriptor` | `AUTO_POSE_DESCRIPTOR` | Reads each pose's box. |

Nodes too wide for the bounds stay where they started along that axis, one a behavior posed included. A `bounds`
whose `transform` is singular holds them there on both. On a clone it clamps the copies,
measuring from the originals' world poses.

### `snapBackOrDelete`

| Argument | Default | Meaning |
|---|---|---|
| `radius` | required | World distance, measured on the first outermost dragged node's origin (`OriginProjection.getOrigin`). |
| `onFreeRelease` | required | `'snap-back'` or `'delete'`: what a release beyond `radius` does. |
| `deleteLabel` | `'Delete'` | The delete ops' label. |
| `origin` | `AUTO_ORIGIN_PROJECTION` | Reads a pose's origin. Required for a `TPose` that is neither `{ x, y }` nor a `Path`. |

A delete takes only the outermost dragged roots, each with its subtree, ordered so an undo restores every sibling
index; the snapshots and indexes are taken in `onStart`. Snapping back is an abort (`null`), not a deferral, which
would commit the translation. On a clone, a release anywhere but a snap target (`ctx.snap`) makes no copy. Since it
defers to `ctx.snap`, put it after a behavior that announces one, such as `snapToContainer`.

### `snapToContainer`

| Argument | Default | Meaning |
|---|---|---|
| `dwellMs` | required | How long the pointer rests over a container before it captures the drag. |
| `findTarget(draggedId, worldX, worldY)` | required | The `SnapTarget` (`parentId`, `slotPose` in world) for a dragged node, or `null`. |
| `isInstant(target)` | none | `true` captures at once, with no dwell. |
| `moveLabel` | `'Move'` | Label of the pose ops. |
| `reparentLabel` | `'Move and reparent'` | Label of the reparenting ops. |

- The first outermost dragged node takes the snapped slot; each other root takes the slot `findTarget` answers for
  it in the same container, and one with none rides along at its offset from the first.
- A target whose container does not take the nodes (`ctx.admits`) is ignored: one removed, hidden, or locked, or one
  `canDropInto` turns away. A mark takes drops only where a `canDropInto` dep says so.
- A move's target that would put a dragged node inside itself is ignored; a clone's copy may land in its original. Staying in the captured container follows the
  slot under the pointer; leaving it withdraws the target (`snap: null`).
- The dwell timer calls `ctx.refresh`, so capture shows without the pointer moving. `onCancel` and `onEnd` stop it.
- The commit reparents each root under the container (onto its layer), appends `ctx.followerOps`, and refuses
  (`null`) when the container's frame is singular. On a clone, the copies drop in through `copyOps` and the
  originals stay put.

### `swapOnDrop`

| `SwapOnDropOptions` | Default | Meaning |
|---|---|---|
| `dwellMs` | `1000` | How long the pointer rests over a node before a release there swaps. |
| `targetAt(point, draggedId)` | the `nodeAtPoint` dep's hit outside the dragged node, or the first ancestor that may trade with it | The node a swap would trade with, or `null`. |

Armed, it slides the target into the dragged node's start place, outlines it (a `'target'` polyline), and shows the
`swap` cursor. Moving off disarms it, and coming back restarts the wait. A drag of several nodes never swaps, nor
does a clone. The commit is `swapOps`, one undo step, and aborts (`null`) when it would write a locked node. The
move action's `swapOnDrop: 'dwell'` param runs the same behavior with the defaults; pass `swapOnDrop(...)` in
`behaviors` for another `targetAt` or wait.

### `momentum`

| `MomentumOptions` | Default | Meaning |
|---|---|---|
| `animator` | required | The canvas's animator, which owns the decay. |
| `friction` | `0.92` | Share of its speed a coast keeps each second, in (0, 1). Anything else throws a `RangeError`. |
| `threshold` | `200` | World units per second: the slowest release that coasts. |
| `velocitySampleMs` | `80` | The window velocity is measured over. A pointer at rest longer than this before the release throws nothing. |
| `now` | `Date.now` | Clock, for tests. |
| `bounds` | none | A `Rect` the node's `(x, y)` is clamped to each tick; its size is ignored. |
| `boundary` | `'stop'` | At an edge, `'stop'` settles at once; `'continue'` keeps decaying along it. |
| `poseDescriptor` | `AUTO_POSE_DESCRIPTOR` | Translates poses. |

A coasting release returns `null` from `onEnd`, suppressing the move's own commit; the coast commits the whole
flick itself once at rest, through the move's commit path. Dragging a coasting node again stops its coast where it
stands.

### `clampMinSize`

`clampMinSize({ minWidth, minHeight })`. The anchored edge stays put, so the dragged edge is pushed back rather
than the node moved, and a box dragged past its anchor comes back to the minimum on the anchor's side. An axis
whose minimum is 0 is not held. While the drag holds the aspect, both axes grow together. Extents are measured
along the start box's sign, so a box stored flipped stays flipped.

### `selectFromLasso`

| `SelectFromLassoOptions` | Default | Meaning |
|---|---|---|
| `mode` | `'intersect'` | The `LassoHitMode` for `hitTestLasso`. An adapter with only `hitTestArea` is asked for the polygon's bounds, whatever the mode. |

A lasso of fewer than two vertices reads as a click: it clears the selection, or with Shift aborts. Otherwise it
replaces the selection with the hits, or with Shift held at the start extends it. An adapter with no
`getSelection`, or with neither hit test, defers to the next behavior.

## Transient commits

A transient commit lands its edit through `scene.untracked`: no undo entry records it, and the consumer `applyOps`
hook is bypassed. `RunLifecycleOptions.transient` (a move or rotate binding's params, the `resizePolicy` dep, or
`MoveOptions`, `ResizeOptions`, `RotateOptions`) sets it. Left unset, any behavior with `defaultTransient: true`
turns it on; an explicit `transient` wins either way.

| Action | Reads `defaultTransient` |
|---|---|
| `move`, `resize`, `rotate` | For the whole commit. |
| `insert` | For a behavior's ops only; the insert's own commit goes through the `insert` dep. |
| `lassoSelect` | No: always transient. |
| `clone` | No: never transient. |

The other `RunLifecycleOptions` fields are `label` (history label; unset, the first op's label, else the
action's), `onRunStart(ids)`, fired once the gesture starts changing poses, and `onRunEnd(committed)`, fired once
per `onRunStart`.

## Snapping is not a behavior

Move, clone, resize, rotate, and insert snap through the `snap` dep's session ([§5.18](18-snapping.md))
before any behavior runs: the session snaps the pointer, and the behaviors fold over what it answered. So a
behavior's `proposed` is already snapped, and a behavior that wants the last word over a snap (`clampMove`) gets
it by running after. Insert lets a point a snap target holds override a behavior. `ctx.snap` and a result's
`snap` field are a different thing: a container slot a behavior announced to the ones after it.

## Running behaviors in an action

An action that takes behaviors runs them with core's helpers, as the editing actions do.

| Function | Does |
|---|---|
| `runBehaviorStart(behaviors, ctx)` | Every `onStart` in order; on a throw, cancels and settles those already started, then rethrows. |
| `reduceBehaviorEnd(behaviors, ctx, own?)` | Every `onEnd` in order; returns the first answer, `undefined` when all deferred. `own` is what `TEnd` adds to `BehaviorEnd` (`OwnEndFields`), required exactly when it adds something. |
| `runBehaviorEnd(behaviors, ctx)` | Every `onEnd`, told `answered: true`, for a commit the host claimed. |
| `runBehaviorCancel(behaviors, ctx)` | Every `onCancel`. |
| `runBehaviorSettled(behaviors, ctx, committed)` | Every `onSettled`. |
| `readRunLifecycle(source, defaultLabel, behaviors?)` | A `RunLifecycle` (`label`, `labelFor(ops)`, `transient`, `start(ids)`, `end(committed)`), `start` and `end` each firing at most once, `end` only after `start`. |
| `commitRunOps(target, lifecycle, ops)` | Commits untracked when transient, else through `applyOps` when wired, else as one history batch. Returns whether it landed: nothing is applied when the finished batch would write what a lock holds (`writesLocked`). |
| `closeRun(run, committed)` | The close a transform action runs from its `finally`: drop the hold, clear the previews, settle the behaviors, fire `onRunEnd`. |
| `runLifecycleParams(options)` | The params entries for `RunLifecycleOptions`, unset keys left out. |

## Read from

`packages/core/src/interactions/gestures/types.ts` and `frames.ts` (`GestureFrames`, members only);
`packages/core/src/interactions/actions/`: `runLifecycle.ts`, `resizeOptions.ts`, `rotateOptions.ts`,
`moveOptions.ts`, `actionParamSchema.ts` (`MoveParams`, `SwapOnDrop`), and `engineDeps.ts` (`ResizePolicy`);
`packages/core/src/core/adapters/types.ts` (`SnapTarget`); `packages/core/src/animation/behaviors/momentum.ts`;
`packages/core/src/canvas/SceneCanvas/selectToolProps.ts` and `features.ts` (`moveBehaviors`, `presetAmbient`);
`packages/core/src/index.ts`, `barrel/routing.ts`, `barrel/interactions.ts`, `barrel/editingSeams.ts`, and
`import-shims/engine.ts`; `packages/routing/src/interactions/scratchKey.ts`;
`packages/editing/src/actions/move/behaviors/` (every file), `move/action.ts`, `move/session.ts`, `move/frame.ts`,
`move/dragSnap.ts`, and `move/commit/index.ts`; `packages/editing/src/actions/resize/behaviors/clampMinSize.ts`,
`resize/action.ts`, `resize/session.ts`, `resize/frame.ts`, and `resize/capture.ts`;
`packages/editing/src/actions/rotate/frame.ts`, `rotate/session.ts`, and `rotate/commit.ts`;
`packages/editing/src/actions/insert/action.ts`, `insert/session.ts`, `insert/frame.ts`, and `insert/commit.ts`;
`packages/editing/src/actions/lassoSelect/action.ts`, `lassoSelect/options.ts`, and
`lassoSelect/behaviors/selectFromLasso.ts`; `packages/editing/src/actions/clone/behaviors.ts` and `clone/action.ts`;
`packages/editing/src/deps/resizePolicy.ts`; `packages/editing/src/tools/select/selectionContributions.ts`,
`tools/shared/insertToolOptions.ts`, `tools/toolOptions.ts`, and `tools/lasso/useLassoTool.ts`;
`packages/editing/src/index.ts` and `package.json` (2026-12-12).

Not yet covered here, and still to be read from the source: the coast `momentum` runs (`coast.ts`,
`coastByWrite.ts`, `coastOnTargets.ts`); the move action's own drop behaviors in depth (`layoutDrop.ts`,
`pageDrop.ts`, `reparentOnDrop.ts`), which belong with §3.8 to §3.10; `GestureFrames` member by member; and the
`ResizeOverlay`, `RotateOverlay`, `InsertOverlay`, `AreaSelectOverlay`, and `LassoSelectOverlay` types beside the
behaviors in `types.ts`.
