---
packages: [core, animator]
---

# 8.5 Animating a scene

Animating a scene means moving what a canvas shows of its nodes: a node's pose, a field of its data, its vertex
colors, or the camera. A **pose target** is the [target](03-targets-and-holds.md) over one node's pose: an
animation on it commits its destination to the document as it starts and shows the travel through the scene's
[overrides](../03-the-scene/15-overrides.md), so nothing is written per frame and history records one move. Every
helper on this page is built on such targets where the adapter offers one, and falls back to writing `setPose` each
frame where it does not.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/core` | `scenePoseTarget`, `createPoseTarget`, `poseAxes`, `createWrittenPoseTarget`, `tweenPose`, `springPose`, `staggerSpringPose`, `animateOnSetPose`, `animateLifecycle`, `bindPoseTransition`, `usePoseTransition`, `glidesByDefault`, `createDepartures`, `createReflowTransition`, `useAnimatedReflow`, `momentum`, `usePoseRun`, `useViewAnimation`, `useViewAnimationOn`, `viewAxes`, `VIEW_ANIMATION_KEY`, `sceneDataTarget`, `showDataField`, `restDataField`, `pathMotion`, `sceneClipTargets`; their option and result types. | React as a peer, as all of core. |
| `@weasel-js/animator` | `tweenVertexColors`, `springVertexColors`, `staggerVertexColors` and their options types, `VertexColorChannel`, `ColorInterpolate`. | No React. |

None of it is on a core subpath. The hooks need React: `usePoseRun`, `useAnimatedReflow`, `usePoseTransition`,
`useViewAnimation`, and `useViewAnimationOn`. The rest runs without a component. The easings (`EASINGS`,
`easeOutQuad`, and the rest), `resolveEasing`, and `SPRING_PRESETS` come from `@weasel-js/geom`, and the color
conversions (`lerpOklab`, `oklchDegToHex`, and the rest) from `@weasel-js/paint`. Core's rig functions are
[§8.7](07-rigs-and-skins.md).

Neighbors: the clock is [§8.1](01-clocks.md); the animator, its tweens, springs, and handles are
[§8.2](02-the-animator.md); targets, holds, axes, and the compositor are [§8.3](03-targets-and-holds.md); clips
that name scene targets are [§8.4](04-timelines-and-clips.md); presentation is
[§8.6](06-presentation.md). What an override is: [§3.15](../03-the-scene/15-overrides.md). What
a commit records and undo during a move: [§3.13](../03-the-scene/13-history-on-a-scene.md). What reflows:
[§3.9](../03-the-scene/09-layout.md). The view: [§4.7](../04-drawing/07-the-view.md). How `momentum` attaches to a
move: [§5.8](../05-input/08-behaviors.md). The adapter: [§3.18](../03-the-scene/18-the-adapter.md). The guide
teaches this in [Chapter 42](../../42-animating-a-scene.md).

## Pose targets

| Function | Answers | For |
|---|---|---|
| `adapter.poseTarget?(id, descriptor?)` | `Target<TPose> | undefined` | Optional on `MoveAdapter`. The scene adapter's is `scenePoseTarget(scene, id, descriptor ?? the adapter's descriptor)`, whose default is `AUTO_POSE_DESCRIPTOR`. |
| `scenePoseTarget(scene, id, descriptor?)` | `Target<TPose> | undefined` | A node of a `PoseTargetScene` (a `Scene` is one). |
| `createPoseTarget(opts)` | `Target<TPose>` | One node over any `get`, `set`, and `PoseOverrides`. |
| `createWrittenPoseTarget(opts)` | `Target<TPose> | null` | A store with no overrides table: React state, a plain record. |
| `poseAxes(descriptor, like)` | `TargetAxes<TPose> | null` | How a pose maps to axes: the descriptor's `axes`, else the pose's flat numeric fields. |

**`scenePoseTarget`** answers the same target on every call for a node, so everything animating it adds.

- **Undefined** for a node not in the scene, or a pose with no axes. A node removed mid-flight keeps its target,
  answering its last pose, until the flight rests; one removed at rest has none.
- **`descriptor`** defaults to `RECT_POSE_DESCRIPTOR` and is read the first time a node's target is made. The node
  keeps it, through a target remade because its pose changed shape at rest (a polygon given more points), until the
  target is dropped.
- **The committed value is the node's document pose.** It is written inside `scene.untracked`, so nothing is
  recorded; a caller that wants the move in history records its own op first, as `tweenPose` does. A commit equal
  field by field to the stored pose writes nothing.
- **The writer wins.** When something else writes the node's pose mid-flight (a drag's commit, an undo), the run
  stops without committing and the node shows the new pose. An override laid over the run, a drag's, is not taken
  back while the run goes on.
- **One commit a frame.** Every target publishing into one overrides table shares one `overrides.commit()` per
  frame.
- Targets of nodes deleted at rest are swept from the table at most once per doubling of its size.

**`createPoseTarget(opts)`** is the same without the scene's bookkeeping. It throws an `Error` for a pose with no
axes. Make one per node: two targets over one node do not add.

| `PoseTargetOptions<TPose>` | Meaning |
|---|---|
| `id` | The node. |
| `get()` | The committed pose. |
| `set(pose)` | Commits a pose: an animation's destination as it starts, and where a canceled one stopped. |
| `overrides` | The `PoseOverrides` the moving pose is published to; installed while the node moves, cleared at rest. |
| `descriptor` | Supplies the axes through `PoseDescriptor.axes`. Without one the pose must be a number, an array of numbers, or an object of numeric fields. |

**`createWrittenPoseTarget(opts)`** keeps the committed pose itself while the node moves and writes the store the
pose on screen each frame; at rest the store holds the committed pose again. A write to the store mid-flight is
not seen, and the next frame writes over it. A node deleted from the store mid-flight is not written back. It answers `null` for a node the store does not hold (`read()` is
`undefined`) or a pose with no axes.

| `WrittenPoseTargetOptions<TPose>` | Meaning |
|---|---|
| `read()` | The store's pose, or `undefined` once the node is gone. |
| `write(pose)` | Writes the store. |
| `descriptor` | As `createPoseTarget`'s. |
| `onRest()` | Called each time the node comes to rest after moving. |

## Moving poses

`tweenPose(animator, adapter, opts)`, `springPose(animator, adapter, opts)`, and
`staggerSpringPose(animator, adapter, opts)` each answer an `AnimationHandle`. `adapter` is a
`PoseAnimationAdapter<TPose>`: `getPose`, `setPose`, and optional `applyOps` and `poseTarget`. Every move of a node
shares the cancel key `pose:<id>`, which `cancelKey`, `pauseKey`, and `isActive` reach.

| `TweenPoseOptions<TPose>` | Default | Meaning |
|---|---|---|
| `id`, `to`, `ms` | required | The node, its destination, and the duration in ms. |
| `from` | where the node is | Where the move appears to start. Nothing is written there. |
| `easing` | the animator's | A `KeyEasing`. |
| `geometry` | the adapter's descriptor | A `PoseDescriptor`: supplies the axes, and its `lerp` is the path the move follows. Without a `lerp` each axis travels in a straight line. |
| `recordOp` | `true` | Record one set-pose op for the whole move before it animates. |
| `opLabel` | `'animate'` | The op's label. |
| `rewind` | `false` | Undone mid-flight, travel back to where it began, and turn forward again if redone. Needs `poseTarget`. |
| `onDone` | none | Called when the move arrives at `to`; with `rewind`, never when it arrives back. |

`SpringPoseOptions<TPose>` has `id`, `to`, `from`, `preset`, `stiffness`, `damping`, `mass`, `geometry`, `recordOp`,
`opLabel`, `rewind`, and `onDone`, with the tween's defaults; its `from` defaults to the pose on screen.
`StaggerSpringPoseOptions<TItem, TPose>` extends the animator's `StaggerOptions` (`cancelKey`, `label` for the stagger
as a whole) with `items`, `delay` (a `StaggerDelay`), `to(item, index)`, `from(item, index)`, and the spring's tuning,
`geometry`, `recordOp`, `opLabel`, and `rewind`; each item is a node id or carries a string `id`, or it throws an
`Error`. With `from`, an item on an adapter with `poseTarget` is shown there from the call and through its delay, by a
hold its spring takes over; a stagger canceled while it waits commits it where it stands, as a canceled spring does.
A stagger that throws as it starts lets go of every item and commits nothing.
On an adapter without one, the item starts at `from` once its delay is over.

**On an adapter with `poseTarget`:**

- **The destination is committed as the move starts.** The document holds `to` throughout; a scene shows the
  travel through its overrides, and a `createWrittenPoseTarget` store is written each frame and `to` at the end.
- **The op goes first.** With `recordOp`, one set-pose op from the committed pose to `to` is applied through
  `applyOps` before the move starts, so one undo returns the node to where it started. A move the animator would
  refuse (`checkTargetTween`, `checkTargetSpring`) throws before the op is written.
- **Moves add.** A second `tweenPose` bends the first toward its own destination and cancels nothing. A
  `springPose` interrupts every move under `pose:<id>` and starts at their velocity, from the pose on screen.
- **A spring ignores `geometry.lerp`:** it moves each axis on its own. Only a tween follows a lerp.
- **Undone mid-flight** (the writer wins, above), the node comes to rest on the undone pose at once. With `rewind`,
  a tween travels back along the positions it passed at the pace it passed them, and a spring springs back from
  where it is at the speed it has. A rewinding tween's easing defaults to `easeOutQuad`.

**On an adapter without one,** or where it answers `undefined`, `setPose` is written each frame along
`geometry.lerp` (defaulting to the adapter’s descriptor, then `RECT_POSE_DESCRIPTOR`), and a new move on the node cancels the one running. A
`geometry` with no `lerp` throws an `Error`. The helper records the op after registering the animation, then restores the starting pose until the first frame.
An undo or another write to the stored pose ends the animation and leaves the written pose in place.

## Animating writes

| Wrapper | Replaces | Result |
|---|---|---|
| `animateOnSetPose(adapter, animator, opts?)` | `setPose` | Every write glides to the new pose. |
| `animateLifecycle(adapter, animator, opts)` | `insertNode`, `removeNode` | Inserts and removals animate, as CSS enter and leave transitions. |
| `<SceneCanvas poseTransition>`, `bindPoseTransition`, `usePoseTransition` | nothing | Glides what the canvas shows when the scene writes a pose, and sees removed nodes off as ghosts. |

Both wrappers answer the adapter they were given with only those members replaced: every other member reads
through to it, prototype methods and private fields included. The pose a wrapper writes without animating survives
any wrapper above it that copies the adapter.

### `animateOnSetPose`

| `AnimateOnSetPoseOptions<TPose>` | Default | Meaning |
|---|---|---|
| `ms` | `200`, or `0` under `prefers-reduced-motion` | The tween's duration. |
| `easing` | the animator's (`easeOutQuad`) | The tween's easing. |
| `spring` | none | `{ preset?, stiffness?, damping?, mass? }`: spring instead of tween. Takes neither `ms` nor `easing`; the type refuses both together. |
| `geometry` | the adapter's | As `tweenPose`'s. |
| `shouldAnimate(id, from, to)` | none | `false` writes through at once. |
| `skipDuringGesture` | `false` | Write through at once for an id in `gestureScope`. Ignored when `shouldAnimate` is set. |
| `gestureScope` | none | The ids a gesture is moving. |
| `opLabel` | `'animate'` | The recorded op's label. |

- **A write from inside another animation's tick** (`animator.isTicking()`) passes straight through. Over a pose
  target it ends the node's glide.
- **A write passed through** for a gesture, or refused by `shouldAnimate`, ends the glide and stands at once.
- **Over a pose target**, the document takes each pose as it is written and only the shown node glides; writing a
  node again while it glides bends the glide toward the new pose, or under `spring` carries its velocity.
- **Over an adapter with no `poseTarget`**, a second write ends the glide and stands at once.

### `animateLifecycle`

`adapter` is a `LifecycleAdapter`: a `PoseAnimationAdapter` with `insertNode(node, index?)` and `removeNode(id)`,
and an optional `incarnation(id)`: a token that stays the same while a node is in the document and differs each time its
id enters again, as `Scene.incarnation` answers. `sceneToAdapter`'s adapter has one.

| `LifecycleAnimation<TPose>` | Default | Meaning |
|---|---|---|
| `enterFrom(final)` | none: inserts are instant | The pose a new node starts at, given where it belongs. |
| `exitTo(current)` | none: removals are instant | The pose a removed node travels to before it goes. |
| `ms` | `200`, or `0` under `prefers-reduced-motion` | |
| `easing`, `geometry` | as `tweenPose`'s | |

- Neither tween records an op.
- **A removal** keeps the node until its exit ends, is canceled, or is interrupted, then removes it at its own pose,
  so undo restores that pose. A second `removeNode` of a leaving node does nothing.
- **Over a pose target an exit is only shown.** It ends whatever is moving the node, starts from the pose on screen, and
  writes nothing: the document holds the node's own pose until the node goes.
- **A node that goes some other way mid-exit** (an undo, a `scene.remove`) ends its exit, and one put back under its id
  is left alone. This needs `incarnation`; without it, the exit ends by removing whatever has the id.
- **An insert of a leaving id** removes the leaving node at once and inserts the new one.
- Without a pose target, the start pose of an entering node is written with the non-animating write, and an error
  from the tween puts the final pose back before it is rethrown. A `setPose` ends the entrance and stands, and a node
  removed partway in is removed at the pose it was inserted at.

### Pose transitions

`<SceneCanvas poseTransition>` takes a `PoseTransitionSeat<TPose>`; absent or `null`, writes snap. It writes nothing:
each glide is shown through the seat's transition, a `ReflowTransition` (see "Reflow glides"), and one object can
serve both props.

| `PoseTransitionSeat<TPose>` | Default | Meaning |
|---|---|---|
| `transition` | required | The `ReflowTransition` that shows each glide. |
| `glides(write)` | `glidesByDefault` | Whether an existing node’s pose write glides. |
| `enter(pose)` | none: added nodes appear in place | Where an added node is first shown, given the pose it was added at. |
| `enters(write)` | every addition but an untracked one | Whether an added node enters through `enter`. Exclude action commits to skip entrances on drawing drag release. |
| `exit(pose)` | none: removed nodes vanish | Where a removed node's ghost glides, fading out, given where it was shown. Needs a transition from `useAnimatedReflow` or `createReflowTransition`. |
| `exits(removal)` | every removal but an untracked one | Whether a `PoseRemoval` is seen off through `exit`. |

**`glidesByDefault(write)`** is true for the origins `'call'`, `'undo'`, and `'redo'`. An action's commit (`'ops'`) is
left out because most actions show their own result, layout writes belong to `reflowTransition`, and `tweenPose`
records its op before it animates.

- Each write glides from the pose it was shown at. A node something else shows through an override (a drag's
  preview, another animation) is left to it. A node already gliding turns toward the new pose from where it is.
- **A ghost** is not a scene node: picking, selection, and history never see it. It is drawn on the
  `'departure-ghost'` render layer as the scene slot draws nodes, at the pose and opacity its glide shows, with the
  data an override showed it with, inside the frame of a parent still in the scene. A node added back while its ghost leaves starts from where the
  ghost was.

`bindPoseTransition(scene, seat, departures?)` subscribes to `scene.onPoseWrite` and answers the unsubscribe; `seat`
is a function read on every write. `usePoseTransition(scene, seat)` does the same for a component's life, following
the latest seat and subscribing only while there is one; it answers the `Departures`. `createDepartures()` makes an
empty set of ghosts:

| `Departures<TPose, TNode>` | Meaning |
|---|---|
| `leave(removal, exit, transition)` | Sees `removal` off toward `exit` of its pose, alpha 1 to 0. Nothing for a transition with no `over`. |
| `recall(id)` | Drops `id`'s ghost and answers where it was shown. |
| `shown()` | Each ghost as a `ShownDeparture`: `{ removal, pose, alpha }`. |
| `subscribe(listener)` | Hears each frame a ghost moves, and each one that comes or goes. |
| `dispose()` | Drops every ghost and the transitions carrying them. |

## Reflow glides

A **reflow glide** carries a sibling a layout displaces to its new slot over time instead of snapping it.
`useAnimatedReflow(scene, animator, opts)`, its options, and the `ReflowTransition` members are in
[§3.9](../03-the-scene/09-layout.md); pass the result to `<SceneCanvas reflowTransition>`.

| Function | Answers |
|---|---|
| `createReflowTransition(scene, animator, opts?)` | An `AnimatedReflow<TPose>`, without React. `scene` is a `ReflowScene`: a pose source with `overrides`. |
| `useAnimatedReflow(scene, animator, opts)` | The same for a component's life, or `null` when `opts` is `null`, `false`, or `undefined`. Option changes apply from the next glide; turning it off snaps everything home. |

- **Each glided node has a target** whose committed value is its slot. A new slot is a new animation under the key
  `reflow:<id>`: a timed glide adds to the ones still running; a `spring` interrupts those on its own target and
  takes their velocity. Another reflow on the same animator gliding a node of the same id shares the key and is
  left running.
- **A pose with no axes** glides by `geometry.lerp` alone, and a retarget restarts it; with no `lerp` either it
  throws an `Error`.
- **Overrides are committed once per animator frame** for every glide that moved.
- **`AnimatedReflow`** adds `dispose()`, which drops every override it holds and leaves the transition usable, and
  `over(scene, geometry)`: the same animator, timing, and label over another scene, for poses `geometry` describes
  given this one's descriptor. Ghosts ride on one.

## Momentum and coasts

`momentum(opts)` is a move behavior: a node released faster than `threshold` coasts on until friction stops it.
`MomentumOptions` and how the behavior attaches are in [§5.8](../05-input/08-behaviors.md#momentum).

| Adapter | How the coast runs |
|---|---|
| With `poseTarget` for every dragged node | **On targets:** a decay per node on its pose target, under `pose:<id>`, with `interrupt: false`, so anything else animating the node adds. The document keeps the pre-drag pose while the node travels and takes the pose it stops at. A node that meets an edge of `bounds` is held there: under `'stop'` it halts, under `'continue'` it coasts on along the free axis at the speed it has left. Another animation that takes the node mid-coast is joined by a spring that carries off what the coast had traveled from the coast's speed. |
| Without | **By write:** one decay of the flick's travel, under a key of its own, shown through `previewPoses` where the adapter has it and `setPose` where it does not. Nothing else animating a node adds to it. |

- **The flick records as one transform**, labeled `'flick'`, once every node has stopped.
- A decay canceled from outside (`cancelAll`, an unmount, its `pose:<id>` key) halts the node where it reached, and
  the flick is recorded as for any other stop.
- Dragging a coasting node again stops its coast and records it where it stands. A `tweenPose` or `springPose` of a
  coasting node ends its coast and owns the node from there.
- A node something else moves or deletes mid-coast, an undo included, drops out where that left it, and nothing is
  recorded for it.

## Pose runs { .react }

`usePoseRun(opts): PoseRun` drives node poses frame by frame through `scene.overrides` and commits them as one undo
entry when `step` reports done or `stop` is called. It runs on `useVisibleRaf`, not on an animator. It publishes
through a hold of its own (`scene.overrides.hold()`), so an override it did not put there belongs to another
gesture: that node is **pinned**, never written or committed, and handed to `step` so the producer can hold its
neighbors against it.

| `UsePoseRunOptions<TPose>` | Default | Meaning |
|---|---|---|
| `scene` | required | Handed a different scene mid-run, the run lets go of the old one's nodes. |
| `step(ctx)` | required | Called once per frame while running; answers a `PoseRunStep`. |
| `label` | `'Layout'` | The undo entry's name. |
| `onCommit(moved)` | none | How many nodes the commit wrote, after the ops land. |
| `commitWith(finished)` | none | The caller's own writes, inside the commit's batch. `finished` is false when `stop` cut the run short. |
| `requestFrame`, `cancelFrame` | `requestAnimationFrame` | Clock injection, for tests. |

Options are read fresh each frame. `PoseRunCtx<TPose>` is `{ pinned: ReadonlyMap<NodeId, TPose>, frame }`, `frame`
counting from 0. `PoseRunStep<TPose>` is `{ poses, done }`: `poses` is an iterable of `[id, pose]` holding the whole
picture, not a delta, and an id it omits stops being published. The frame is published whether or not `done`.

| `PoseRun` | Meaning |
|---|---|
| `start()` | Begins a run, frames from 0. Does nothing while running. |
| `stop()` | Commits what is published, then drops the overrides. |
| `cancel()` | Drops the overrides and writes nothing, as a canceled drag. |
| `isRunning()` | |

- **One rule picks the nodes a run writes**, for each frame and again at the commit: the node exists, is not locked,
  and is not pinned. A node locked mid-run leaves the next frame and is drawn at its saved pose, and one locked after
  the last frame is not committed. `pinned` still names only nodes another gesture moves, not locked ones.
- **The commit** is `scene.batch(label, …)` of `setPose` for each published node that rule still allows.
- **A `step` that throws** (or a lazy `poses` that throws) ends the run as `cancel` does, and the error goes on.
- **A run ended from inside its own frame**, by `step` or its lazy `poses` calling `stop`, `cancel`, or `cancel` then
  `start`, discards that frame: it is neither shown nor counted against a run started in its place.
- **Unmounting** abandons the run without writing.

## The camera

A canvas's camera runs on an animator of its own, never the `<SceneCanvas animator>` prop's, so the consumer's
`cancelAll()` or `pause()` leaves it alone. `SceneCanvasApi` carries:

| Member | Meaning |
|---|---|
| `animateView(to, opts?)` | Glides to a `View`, or to a function of the pending target when one is in flight, so steps compound. Any other view write cancels it. |
| `animateViewToBounds(bounds, opts?)` | Glides to fit world `bounds`, as `fitViewToBounds` fits them. `AnimateToBoundsOptions` is its options with the ones below. `false`, moving nothing, when there is nothing to fit. |
| `stopViewAnimation()` | Cancels; the view stays where it is. |
| `isViewAnimating()`, `viewAnimationTarget()` | Whether one is in flight, and where it is heading (`null` when none is). |
| `camera` | `{ target: Target<View>, animator }`: the view as a target, and the animator that moves it. |

| `ViewAnimationOptions` | Default | Meaning |
|---|---|---|
| `ms` | the `view.animationMs` kit setting, else 250; `0` under `prefers-reduced-motion` | |
| `easing` | `easeOutCubic` | An `EasingSpec`. |
| `interpolator` | the kit's log-scale, fixed-anchor curve | An `InterpolatorFactory<View>`. |
| `onDone` | none | When the target is reached; not on cancel. |

**Shakes and nudges.** An animation started on `camera.animator` with `camera.target` adds to a glide in flight.
Started without a `cancelKey`, neither `animateView` nor `stopViewAnimation` ends it, nor does an outside view write.
A target is moved by one animator at a time, so use `camera.animator`. core has no shake helper of its own.

`viewAxes` maps a `View` to four axes, `x`, `y`, `scale.x`, `scale.y`. `useViewAnimation(view, animator?)` and
`useViewAnimationOn(view, animator)` build the `ViewAnimationApi` behind this for any `ViewChannel` (`get`, `set`);
the first makes an animator when given none. Each instance's animations run under `VIEW_ANIMATION_KEY` (`'view'`)
plus an id of its own, so two instances on one animator are independent, and each starts from where the last one
was.

## Vertex colors

From `@weasel-js/animator`. Each moves the node's color target, `animator.colorOverrides.target(id, channel, n)`,
rather than the scene: nothing is recorded and the node's data is untouched. `<SceneCanvas animator>` paints
`animator.colorOverrides` onto the scene's nodes.

| Function | Options beyond `id`, `channel`, `from`, `to`, `onDone` |
|---|---|
| `tweenVertexColors(animator, opts)` | `ms` (required), `easing`, `interpolation`, `interpolate`. |
| `springVertexColors(animator, opts)` | `preset`, `stiffness`, `damping`, `mass`. |
| `staggerVertexColors(animator, opts)` | `anchorMs` and `perAnchorDelay` (required), `origin`, `easing` (default linear), `interpolation`, `interpolate`. |

- **`channel`** is a `VertexColorChannel`, `'fill'` or `'stroke'`. The cancel key is `colors:<id>:<channel>`.
- **`from` and `to`** are flat per-anchor RGBA in 0..1 floats, of equal length and a positive multiple of 4, or the
  call throws an `Error`. Both are copied.
- **`interpolation`** is a `ColorSpace`, default `'rgb'`; `interpolate`, a `ColorInterpolate` `(from, to, t) => number[]`,
  replaces it. A spring moves each number on its own, so its path is a straight line in RGB and may overshoot; it
  rests within 0.001.
- **A tween or stagger adds** to others on the same node and channel; **a spring interrupts** them and starts at
  their velocity.
- What it painted is dropped when the last animation on the node and channel finishes, and held where it stood if
  canceled, until `animator.colorOverrides.clear`.
- **A stagger** runs anchor `i` starting `|i − origin| × perAnchorDelay` ms in, for `anchorMs`. `origin` is
  `'first'` (default), `'last'`, or an index clamped to the anchors. A negative or non-finite `anchorMs` or
  `perAnchorDelay`, or a non-finite index, throws a `RangeError`.

## Data targets

`sceneDataTarget(scene, id, lens, axes?)` is the target of one field of node `id`'s data: the same one on every
call with the same `lens.key`. Its committed value is the field in the stored data, written with `scene.update`
inside `scene.untracked`; the value on screen reaches painting and picking as an override's `data` function. It
answers `undefined` for a node not in the scene, and throws, as `createTarget` does, for a field with no axes unless
`axes`, or else the lens's own `axes`, maps it. It reads no pose, so a scene of any pose takes it.

| Name | Shape |
|---|---|
| `DataLens<TData, T>` | `{ key, get(data), with(data, value), axes?(like) }`: `with` answers new data and leaves its argument alone. Two lenses with one `key` are one field. `axes`, optional, maps a field that is not plain numbers, given the value it starts from. |
| `DataTargetScene<TData>` | `overrides`, `get(id)`, `update(id, { data })`, `untracked(fn)`. A `Scene` is one. |
| `showDataField(scene, id, lens, value)` | Shows a field at `value`. Call `overrides.commit()` once the frame's fields are set. |
| `restDataField(scene, id, key)` | Stops showing it; answers whether it was shown. |

A node has one override ply however many of its fields move, each lens applied in the order its field was first
shown, cleared when the last comes to rest. A clip names a field `data:<node id>.<field>`
([§8.4](04-timelines-and-clips.md), `sceneClipTargets`).

## Path motion

`pathMotion(path, opts?): PathMotion<TPose>` is a `PoseDescriptor` whose `lerp` carries a pose along `path` by
length, for `tweenPose`'s `geometry`, a sampled track's `interpolate`, or anything that takes a lerp. `TPose`
defaults to geom's `FramedRect`. `path` is a `Path` or a two-component `LengthTable`.

| `PathMotionOptions<TPose>` | Default | Meaning |
|---|---|---|
| `descriptor` | `RECT_POSE_DESCRIPTOR` | Reads and writes the pose; its other methods are the result's. |
| `anchor` | `{ x: 0.5, y: 0.5 }` | The point that rides the path, as fractions of the unrotated bounds. It turns with the pose; a box pose's `transform` skews or stretches it. |
| `orient` | `false` | Turn the pose to the tangent's angle. Needs a descriptor with `withRotation`, or throws an `Error`. |
| `rotationOffset` | `0` | Radians added to the tangent under `orient`. |

`PathMotion` adds `table` (the length table), `at(pose, u)` (the pose placed at fraction `u` of the length, clamped
to 0..1, `NaN` read as 0; `at(pose, 1)` is the `to` of a move along the path), and `lerp(a, b, t)` (the descriptor's
own lerp, then placed at `t`). Fraction `t` of the move is fraction `t` of the length, so easing shapes the speed. A
pose that does not start on the path's start jumps there on the first frame. A three-component table throws an
`Error`; `@weasel-js/kernel3d`'s `pathMotion3` is the 3D form.

## Pose blending

No pose-blending function exists in core's animation module or in `@weasel-js/animator`. Poses blend through holds
on a pose target: each hold's `weight`, `axes`, and `composite` ([§8.3](03-targets-and-holds.md#holds)), which a
clip's sampled tracks use too ([§8.4](04-timelines-and-clips.md)).

## Why scene nodes cannot go to the compositor

A run is handed to the browser's compositor only on a target made by `createElementTarget`
([§8.3](03-targets-and-holds.md#element-targets-and-the-compositor)). Pose targets, data targets, glides, and
the camera's target are made by `createTarget`, so a `compositor: 'require'` run on one throws an `Error` naming
that rule, and `'auto'` runs on the main thread. `tweenPose`, `springPose`, and the wrappers pass no `compositor`
option.

## Read from

In `packages/core/src/animation/`: `index.ts`, `poseTarget.ts`, `writtenPoseTarget.ts`, `poseHelpers.ts`, `staggerSpringPose.ts`,
`rewind.ts`, `motionMs.ts`, `wrappers/` (`index.ts`, `animateOnSetPose.ts`, `instantPose.ts`,
`animateLifecycle.ts`, `overlayAdapter.ts`), `poseTransition.ts`, `departures.ts`, `reflow.ts`, `reflowGlide.ts`,
`behaviors/` (`momentum.ts`, `coast.ts`, the heads of `coastByWrite.ts` and `coastOnTargets.ts`), `dataTarget.ts`,
`pathMotion.ts`, and `clipTargets.ts`. In `packages/core/src/`: `domains/poseRun/usePoseRun.ts`;
`core/adapters/types.ts` (`MoveAdapter.poseTarget`); `canvas/sceneAdapter/sceneAdapter.ts`; `canvas/SceneCanvas/props.ts`,
`useCanvasCamera.ts`, and the head of `useDepartureGhostLayer.ts`; `canvas/extension/canvasExtension.ts` (`SceneCanvasApi`);
the declarations in `core/viewport/useViewAnimation.ts`; `core/scene/poseWrites/poseWrites.ts` (`PoseWriteOrigin`);
`layout/types.ts` (`ReflowTransition`); and `barrel/interactions.ts`, `barrel/viewport.ts`, and
`import-shims/engine.ts` for the exports. In `packages/animator/src/`: `colorHelpers.ts`, `colorInterpolate.ts`,
`colorRegistry.ts` (`VertexColorChannel`), `index.ts`, and `engine/handoff/eligible.ts` (2026-12-13).

Not yet covered here, and still to be read from the source: `ColorOverrideRegistry` and `TrimOverrideRegistry`
(`animator.colorOverrides`, `animator.trimOverrides`), `cycleVertexColors` and the color arrays beside it, the
camera runner's own interpolator (`core/viewport/useViewAnimation.ts` below its declarations), and how
`coastByWrite.ts` treats an edge under `'continue'`.
