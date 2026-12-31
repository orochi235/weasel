---
packages: [d3]
---

# 8.9 Data joins

A **data join** binds an array of data to the leaves of a scene by key: a datum whose key the scene lacks
**enters** as a new mark, one whose key names a mark already there **updates** it, and a mark left without a
datum **exits**. `d3Bind` does this in one undo entry and returns a **selection**, the bound nodes in data order,
which can start a **transition**: a chain of per-item tweens with delays, custom tweens, and removal on end, run
on the animator. The names and the chaining follow d3-selection and d3-transition; neither is a dependency, and
the nodes are scene marks, not DOM elements.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/d3` | `d3Bind`, `transitionCancelKey`, and the types `D3BindOptions`, `D3Binding`, `D3Selection`, and `D3Transition` | Its own code uses no React and no DOM; it imports `@weasel-js/core`'s root, which needs both ([§1.2](../01-orientation/02-packages.md)). |

The package has one entry. `@weasel-js/core` and `@weasel-js/animator` are peers, pinned exactly; it depends on
`@weasel-js/registry`. The animator is needed only to start a transition, and can come from `useAnimator` or from
`createHostedAnimator` without React ([§8.2](02-the-animator.md#without-react)). The manifest's `weasel.tier` is
`other`.

Neighbors: the animator whose `tween` runs every transition, and its `cancelKey`, are
[§8.2](02-the-animator.md); a transition moves no target and takes no hold ([§8.3](03-targets-and-holds.md)).
Pose targets and the lifecycle animation of a scene's own adds and removes are
[§8.5](05-animating-a-scene.md#animatelifecycle). Force layouts come from [§8.8](08-simulation.md), whose forces
are d3-force's, with nothing from this package. The direct mutators a join writes through, and batches, are
[§3.12](../03-the-scene/12-changing-a-scene.md); marks, ids, and incarnations are
[§3.2](../03-the-scene/02-nodes.md). Scales, axes, and chart marks are
[§10.2](../10-other-spaces/02-scales-and-charts.md).

## `d3Bind`

```ts
d3Bind<TData, TLayer extends string, TPose, TPayload = Record<string, unknown>>(
  scene: Scene<TPayload, TLayer, TPose>,
  data: readonly TData[],
  options: D3BindOptions<TData, NoInfer<TPose>>,
): D3Binding<TData, TPose, TPayload>
```

Returns a builder and writes nothing. `TPayload` is the scene's node data type, inferred from `scene`.

### `D3BindOptions`

| Option | Default | Meaning |
|---|---|---|
| `key` | required | `(d, i) => string`: the node id for each datum. The join diffs by it. |
| `layer` | the first of `scene.layers`, user or system | The layer the binding enters, updates, and exits marks on. |
| `animator` | none | The `Animator` that transitions run on. Only `.transition()` needs it. |
| `poseDescriptor` | `RECT_POSE_DESCRIPTOR` for rect poses | A `PoseDescriptor` whose `lerp` tweens poses. Required when passing an animator for non-rect poses. |

### `D3Binding`

| Method | Meaning |
|---|---|
| `pose(fn)` | `(d, i) => TPose`. An entering node's pose, and an updating node's new pose. Returns the binding. |
| `payload(fn)` | `(d, i) => TPayload`. An entering node's data, and the data that replaces an updating node's. Returns the binding. |
| `enterFrom(fn)` | `(d, i) => TPose`. The pose an entering node's first transition starts from. Without it, entering nodes snap in at their `.pose()`. Returns the binding. |
| `exit(fn)` | `(exit: D3Selection<TPayload, TPose>) => void`. Takes over the exiting marks; see "Exit". Returns the binding. |
| `join()` | Writes the diff and returns a `D3Selection<TData, TPose>` of the entering and updating nodes. |

**`.payload()` is required by type** unless an empty object is a `TPayload`: without it an entering node's data is
`{}`, and `join()`'s `this` type makes the call a compile error.

## The join

`join()` splits the data against the marks on the binding's layer:

| Set | Which | What it writes |
|---|---|---|
| Enter | A datum whose key names no node, | `scene.add({ id: key, kind: 'mark', layer, pose, data })` |
| Update | a datum whose key names a mark on the layer, | `scene.setPose(id, pose)` when the binding has `.pose()`, then `scene.update(id, { data })` when it has `.payload()` |
| Exit | a mark on the layer whose key no datum has. | `scene.remove(id)`, unless the binding has `.exit()` |

Rules that bite:

- **The binding owns every mark on its layer.** Any mark there that the data does not name exits, whoever added
  it. Groups on the layer are never touched.
- **One join is one undo entry.** Every write happens inside `scene.batch('d3Bind.join', …)` through the scene's
  direct mutators, recorded as their kit ops ([§3.12](../03-the-scene/12-changing-a-scene.md#direct-mutators)),
  not through `applyBatch`. Writing what a node already holds records nothing. A write the scene refuses, such as
  one on a locked layer, throws out of `join()` and the batch reverts every write it made.
- **Every mapper runs before anything is written.** A mapper that throws leaves the scene as it was.
- **Without `.pose()`** updating nodes keep their pose and data, and an entering one throws
  `d3Bind.join: enter node has no pose`. A `.pose()` that answers `undefined` throws for either.
- **A key throws when it is reused**: two data with one key, or an entering key the scene already gives a group,
  or a mark on another layer.
- **A scene with no layers** throws unless `layer` is passed.
- **A hole in a sparse array is no datum.** It is skipped, and the `i` every mapper and the selection see counts
  only the data present.
- **Order.** The selection's `ids` and `data` follow the data array, not the scene's order of children.
- **Prior poses** are read before the batch: an updating node's pose before the join, an entering node's
  `.enterFrom()` pose, or its `.pose()` without one. The first transition on each node tweens from there; see
  "The first transition after a join".
- **A key that comes back stops its pending removal.** Once the outermost batch lands, every bound and exiting key cancels the
  removals that were pending when the join wrote its changes. A node still fading out of an earlier exit rebinds as an update, and its
  exit chain stops for that node without an interrupt.
- **A join inside a `scene.batch` that throws** is taken back whole: the exits it would have stopped run on and
  still remove their nodes, and earlier joins keep their prior poses.

Running transitions continue writing poses across a join. To snap to the joined poses, interrupt the running
transition on the returned selection. For an unnamed transition:

```ts
d3Bind(scene, data, { key: (d) => d.id, animator })
  .pose((d) => d.pose)
  .join()
  .interrupt();
```

Pass the transition's name to `interrupt(name)` for a named transition.

### Exit

With `.exit(fn)`, `join()` leaves exiting marks in the scene and calls `fn` after the batch with a selection
over those that are still present. Its `data` is each node's scene data (`TPayload`). A transition on this
selection moves a node only where it has `.pose()`. The usual body is
`exit.transition()…remove().end()`.

## `D3Selection`

| Member | Meaning |
|---|---|
| `ids` | `readonly NodeId[]`, in data order. |
| `data` | `readonly TData[]`, the bound data, in the same order. |
| `filter(pred)` | `(d, i) => boolean`. A selection over the matching nodes. It shares the prior poses with this one, so whichever starts a transition on a node first takes that node's tween from its prior pose. |
| `each(fn)` | `(d, id, i) => void` for each node. Returns the selection. |
| `transition(name?)` | A `D3Transition` named `name`, `''` when omitted. Throws without `animator`. |
| `interrupt(name?)` | Interrupts every transition named `name` (the unnamed ones when omitted) running or waiting on these nodes. Skips a node removed and replaced under its id since the selection was made. Does nothing without `animator`. Returns the selection. |

## `D3Transition`

A transition is **lazy**: nothing is written and no tween spawns until `.end()` is called on it or on any
transition chained to it, and that starts the whole chain. Configure everything before `.end()`.

| Method | Default | Meaning |
|---|---|---|
| `duration(ms)` | `250` | How long each item's tweens run. Throws a `RangeError` on `NaN`. |
| `ease(fn)` | the animator's `easeOutQuad` | `(t) => number`, handed to each tween. |
| `delay(ms)` | `0` | A number, or `(d, i) => number`, per item; see "Delays". Throws a `RangeError` on a `NaN` number. |
| `pose(fn)` | none | `(d, i) => TPose`, the item's target pose. Throws at once when the pose descriptor has no `lerp`. |
| `tween(opts)` | none | A custom tween; see "Custom tweens". |
| `on(event, fn)` | none | `'start'`, `'end'`, or `'interrupt'`, with `() => void`; see "Events". |
| `transition()` | | A transition chained after this one; see "Chains". |
| `remove()` | | Deletes each node when this transition ends on it; see "Removing on end". |
| `end()` | | Starts the chain and returns a `Promise<void>`. |
| `interrupt()` | | Stops this transition on every item, and every transition chained after it. |

Every method but `transition`, `end`, and `interrupt` returns the transition.

### Items and tweens

Each bound node is an **item**. When its delay is over, the item claims its transition name on the node and fires
`start` if it is the first item to start. It then reads the pose and tween values and starts up to three kinds of
`animator.tween`:

- **Its pose,** when it has somewhere to go: from where the node stands to `.pose()`'s target. Each frame writes
  the pose with a bare `scene.setPose`, so each frame is recorded as any bare `setPose` is, one entry unless the
  scene's `coalesceWindowMs` merges them ([§3.13](../03-the-scene/13-history-on-a-scene.md)).
- **Each custom tween** registered with `.tween()`.
- **A hold,** when it has neither: a tween of nothing that lasts the duration, so the item still takes its time,
  still fires `start`, and still interrupts the transition of its name on its node.

The item finishes when all of its tweens have. A pose pair the descriptor's `lerp` throws on, such as two polygons
of different vertex counts under `pathPoseDescriptor`, warns, lands on the target at the first frame, and still
lasts the duration.

### The first transition after a join

The first transition to start on a node after its join tweens it from its prior pose to `.pose()`'s target, or
without `.pose()`, to the pose the join wrote. To do that, `.end()` first writes every such node back to its
prior pose in one `scene.batch('d3Bind.transition', …)`, one undo entry, before any delay starts, so no node
shows the joined pose for a frame or holds it through its delay. That node's prior pose is then used up: any
later transition tweens from where the node stands, and moves it only with `.pose()`. A later join that binds
or exits the same mark also retires the earlier join's prior pose.

- **Without a `lerp`** where this first transition would move a node, `.end()` throws and starts nothing.
- **A scene that refuses the batch** (a locked layer) makes `.end()` throw and leaves the transition unstarted;
  `.end()` can be called again once the scene allows the writes.
- **Inside a `scene.batch`,** `.end()` writes the prior poses into that batch's entry, and its items start once the
  batch lands. When the batch throws, the transition is interrupted without having stopped any other.
- **An older transition still moving the node** through this one's delay wins the start value: the tween starts
  from where the node stands when the delay ends, as d3 reads a start value when the item starts.

### Delays

- **A delay function** is called once per item, when the item's turn comes. Negative values count as 0.
- **`Infinity`** holds the item until it is interrupted.
- **A function answering `NaN`** for an item warns and starts it at once.
- **Delays use the animator's clock.** Pausing or slowing the animator pauses or slows the wait. Canceling or
  disposing of the animator interrupts waiting items.
- **On a chained transition** an item's delay counts from the moment its previous transition finished it.

### Custom tweens

```ts
tween<TValue>(opts: {
  name: string;
  from: (d: TData, i: number) => TValue;
  to: (d: TData, i: number) => TValue;
  interpolate?: (from: TValue, to: TValue) => (t: number) => TValue;
  apply: (d: TData, id: NodeId, value: TValue) => void;
}): this
```

`from` and `to` are read when the item starts, and `apply` receives each frame's value. A transition runs one
tween per `name`: a second `.tween()` of the same name replaces the first. Without `interpolate`, a number, a
numeric array, or a numeric record tweens as the animator tweens it; any other value makes the animator refuse
it, and the item is dropped as an interrupt. `apply` is the consumer's write, and records whatever it writes.

### Events and `end()`

| Event | Fires |
|---|---|
| `'start'` | Once, after the first item claims its transition name on its node and before it reads tween values. |
| `'end'` | Once every item is done, when none of them was interrupted. |
| `'interrupt'` | In place of `'end'`, when any item was interrupted or the whole transition was. |

Listeners take no arguments and fire once per transition, not per item. The promise from `end()` resolves when
the transition ends either way and never rejects. A **lost** item, one whose node left the scene or was replaced
under its id, is dropped without counting as interrupted.

### Interruption

Tweens run under a cancel key per scene, transition name, and node, so transitions of different names on one
node run side by side, and two of one name do not:

- **A transition starting on a node** interrupts the one of its name running there and any of its name created
  before it that are waiting there. One created after it waits its turn.
- **Interrupting a transition** interrupts the transitions chained after it, not a sibling chained off the same
  parent. An item interrupted on its node stops in its own transition and every one chained after it.
- **A tween stopped from outside,** by `animator.cancelKey`, `cancelAll`, or a tick that threw, interrupts its
  item.
- **A callback that throws** (a delay, a `.pose()` target, a custom tween's `from` or `to`) logs an error and
  drops its item as an interrupt; the rest run and end.
- **A node that leaves the scene** mid-transition, by undo or any outside `remove`, or that another node replaces
  under its id, stops its item through the whole chain: nothing writes to the id again, and no pending
  `.remove()` deletes it.

### Chains

`.transition()` on a transition makes one that starts on each item once this one finishes that item, with the
same name, and this one's duration and ease as they stand at the call. An item dropped from a transition never
reaches the ones after it. Chaining off a transition already running queues the new one behind it, and an item
already finished starts on a microtask, so the new transition can be configured first. Chaining off an
interrupted transition makes one already interrupted.

### Removing on end

`.remove()` deletes each node with `scene.remove` when this transition finishes it, one undoable delete per node.
It is armed at the call, not at `.end()`, so a join that takes the key back before a lazy chain starts still
cancels it.

- **Not removed:** an interrupted item, or one whose node left the scene or was replaced under its id.
- **A join that rebinds the key** cancels the removal and stops that item through its chain.
- **A delete the scene refuses** (a locked layer) logs an error and leaves the node where it stands.

### `transitionCancelKey`

```ts
transitionCancelKey(scene: object, name: string, nodeId: string, tween?: string): string
```

The cancel key of the pose tween that a transition named `name` runs on `nodeId` in `scene`, or with `tween`,
of its custom tween of that name. Hand it to `animator.cancelKey` or `isActive`
([§8.2](02-the-animator.md#control-over-everything)). Each scene gets a token of its own, so two scenes sharing
one animator never share a key.

## Next to d3

| Same as d3 | Different |
|---|---|
| A join by key into enter, update, and exit. | `join()` takes no arguments: the binding works out the three sets, and `.exit(fn)` hands over the exit set. |
| `transition.transition()` chains on per item with the same name, duration, and ease. | Nodes are scene marks; `.pose()` and `.payload()` stand where `attr` and `style` would. |
| `.remove()` deletes each node as its transition ends, as `transition.remove()` does. | A transition starts at `.end()`, not on its own. |
| One tween per name, replaced by a later one. | The default ease is the animator's `easeOutQuad`. |
| A transition starting on a node interrupts the running one of its name and those created before it. | Events fire once per transition, and their listeners get no datum. |
| Start values are read when the item starts, and a value that cannot be interpolated jumps to its end. | Every join, seed, frame, and removal is a recorded scene edit. |

d3-force's forces run unchanged in `useSimulation` ([§8.8](08-simulation.md#forces)).

## Example

The site's sortable bar demo joins on each change and staggers the move (`apps/site/demos/D3SortableDemo.tsx`):

```ts
d3Bind(scene, items, { key: (d) => d.id, animator })
  .pose(poseFor)
  .enterFrom((d, i) => ({ ...poseFor(d, i), y: BASELINE_Y, height: 0 }))
  .payload((d) => ({ fill: { paint: solid(d.color) }, stroke: BAR_STROKE, value: d.value }))
  .join()
  .transition()
  .duration(600)
  .ease(easeInOutCubic)
  .delay((_d, i) => i * 30)
  .end();
```

## Read from

In `packages/d3`: `package.json`, `README.md`, and in `src/`: `index.ts`, `types.ts`, `bind.ts`, `selection.ts`,
`pendingRemovals.ts`, `cancelKey.ts`, `transition.ts`, `transitionHandle.ts`, `transitionRuns.ts`,
`transitionTweens.ts`, `transitionProgress.ts`, `transitionRemoval.ts`, and `liveTransitions.ts`. Beside them:
`packages/registry/src/signals/after.ts`, the default easing in `packages/animator/src/engine/tweenAnimation.ts`,
`RECT_POSE_DESCRIPTOR` in `packages/core/src/core/geometry/poseDescriptor.ts`, and the join in
`apps/site/demos/D3SortableDemo.tsx` (2026-12-13).
