---
packages: [animator]
---

# 8.3 Targets and holds

A **target** is one value an animator moves: the caller says how to read and write its committed value and how to
show it, and every animation passed that target adds to it. A tween or spring on a target commits its destination
as it starts and shows what it has left to travel, so a second animation started mid-flight bends the first
rather than canceling it. A **hold** shows a value in place of the committed one until it is released. A **target
table** keeps thousands of like targets as rows of flat arrays, and an **element target** shows its value as an
element's inline style, where a run can be handed to the browser's compositor.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/animator` | `createTarget`, `createTargetTable`, `createElementTarget`, `COMPOSITOR_PROPERTIES`, `checkTargetTween`, `checkTargetSpring`; the types `Target`, `TargetOptions`, `TargetAxes`, `AxisBuffer`, `AxisName`, `AxisRef`, `OnTarget`, `TargetTweenOptions`, `TargetSpringOptions`, `TargetPhysicsOptions`, `TargetDecayOptions`, `Interrupt`, `HoldOptions`, `HoldHandle`, `HoldComposite`, `HoldRowsOptions`, `RowsHoldHandle`, `TargetTable`, `TargetTableOptions`, `ShownArray`, `CompositorMode`, `ElementTargetOptions`, `ElementTargetBase`, `ElementTargetHeld`, `ElementTargetKept`, `ElementStyle`, `StyledElement`, and `ElementAnimation`. | No React. |

`animator.hold` and `animator.holdRows`, and the target forms of `tween`, `spring`, `physics`, and `decay`, are
members of the `Animator`, which `useAnimator` (`@weasel-js/animator/react`, needing React) or
`createHostedAnimator` (no React) makes. Nothing on this page needs React of its own. The element types are
declared structurally, so the root entry typechecks without lib.dom.

Neighbors: the clock an animator runs on is [§8.1](01-clocks.md); the animator's loop, its control calls, and the
`onTick` forms of the primitives are [§8.2](02-the-animator.md); timelines and clips, whose tracks hold targets
too, are [§8.4](04-timelines-and-clips.md); pose targets on a scene, built on these, are
[§8.5](05-animating-a-scene.md); `rig.target` is
[§8.7](07-rigs-and-skins.md). What a scene's shown state is, which a pose target
publishes into, is [§3.15](../03-the-scene/15-overrides.md), and what a recorded write is,
[§3.13](../03-the-scene/13-history-on-a-scene.md): a commit here is a call to the target's `set`, and what that
records is up to `set`. The guide teaches targets in [Chapter 41](../../41-time-and-the-animator.md).

## A target

`createTarget<T>(opts: TargetOptions<T>): Target<T>` makes a target over a value the caller owns.

| `TargetOptions` field | Default | Meaning |
|---|---|---|
| `get()` | required | The committed value: what shows when nothing moves it. |
| `set(value)` | required | Commits a value: an animation's destination as it starts, and where a canceled one stopped. |
| `axes` | read from `get()` at creation | A `TargetAxes<T>`. The default covers a number, an array of numbers, or a plain object whose fields are all numbers; any other value without `axes` throws an `Error`. |
| `show(value)` | none | Once a frame, after the frame's animations, with the value to show: every frame it moves, as an animation starts on it or is redirected, and once more as it comes to rest. Omit it where the reader calls `read()` itself. |
| `publish()` | none | Once a frame, after every target shown that frame. Targets passing the same function share one call, for a table that publishes many at once. |

| `Target` member | Meaning |
|---|---|
| `read()` | The value to show: the committed value, what its holds make of it, and what every running animation has left to travel. With nothing moving or holding it, `get()` itself. |
| `readInto(out, at = 0)` | As `read`, as `axisCount` numbers written into an `AxisBuffer` (`Float64Array`, `Float32Array`, or `number[]`) from `at`, in `axes.to` order, with no value built. |
| `axisCount`, `axes` | How many numbers it has, and its `TargetAxes`. |
| `axisIndexes(refs)` | The indexes of the axes `refs` names. See "Axes". |
| `committed()` | `get()`. |
| `commit(value)` | Writes the committed value. Running animations go on adding to the new one; with none, it is shown (`show`, then `publish`) at once. A run on the compositor is taken back first. |
| `active` | Whether any animation or hold moves it, or a run on the compositor. |
| `stop(opts?)` | Stops everything moving it. Each animation commits where it was, so the value on screen stays; `{ commit: false }` leaves the committed value as it stands and shows it, for use after something else wrote it mid-flight. |

- **One animator at a time.** Starting an animation or a hold on a target another animator is moving throws an
  `Error`; it frees once that animator's last animation on it ends.
- **A `show`, `publish`, or `get` that throws** during a frame is logged, and everything moving that target is
  stopped; the frame goes on.
- **A target passed to the animator** that `createTarget` (or a function built on it) did not make throws an
  `Error`.

### Axes

`TargetAxes<T>` maps a value to the flat numbers animations move.

| Member | Meaning |
|---|---|
| `count` | Numbers per value. |
| `to(value)`, `from(axes)` | Value to numbers and back. |
| `angles?` | Axes that are angles in radians: an animation takes the short way round to its destination, and holds meet at the direction they average to. |
| `rotations?` | The first axis of each block of four holding a unit quaternion `[x, y, z, w]`. A rotation turns along the short arc and composes with others by the Hamilton product rather than adding axis by axis; the target may show `q` or `-q`. |
| `names?` | A name per axis, for `axes` options. A dot makes a path: `knee.rotation` is also reached as `knee`. |
| `paths?` | Each name's steps, where a step holds a dot (`['spine.001', 'rotation']`). Without it, every dot is a step. |
| `add?(value, delta)` | Optional fast path: `value` plus `delta`, with no array between. `delta` is reused once the call returns. |
| `write?(value, out, at)` | Optional fast path: `value`'s numbers into `out` from `at`. `readInto` goes through it. |

A rotation block that does not fit in `count`, or overlaps another block or an angle, throws an `Error` at
`createTarget`. A value or destination whose rotation is not a unit quaternion throws; a velocity is not checked.
The default axes of a plain object name each field, one step each, so a dot in a field's name makes no path.

`AxisRef<T>` is an index or an `AxisName<T>`: a field of a plain object, or a dotted path into a nested one
(`never` for a number or an array, whose axes have indexes only). `target.axisIndexes(refs)` resolves a list:

- A name answers the axis called exactly that, or every axis under it as a path, in axis order. Each index appears
  once, where first named.
- It throws an `Error` for an index out of range, a name on a target whose axes have none, a name nothing answers
  to (the message lists the first eight names), or a name that is both one axis and the start of another's path.

## Animations on a target

Each primitive of [§8.2](02-the-animator.md) moves a target when given `target`. Every target form takes `OnTarget<T>`:

| `OnTarget` field | Default | Meaning |
|---|---|---|
| `target` | required | The `Target<T>` to move. |
| `onTick` | none | `(value: T) => void`, once a frame with this animation's own value: its destination plus what it has left to travel, not the target's whole value. |
| `onDone` | none | Runs once it ends on its own. |
| `cancelKey` | none | See "Interrupting". Leave it off to let animations on one target add. |
| `interrupt` | `true` | An `Interrupt`: `true` interrupts every holder of `cancelKey`, `'target'` only those on this target, `false` none (it takes the key and adds to them). |
| `label` | none | Names it in events and `animator.live()`. |
| `compositor` | `'off'` | A `CompositorMode`; see "Element targets and the compositor". |

| Options | Fields beyond `OnTarget` |
|---|---|
| `TargetTweenOptions<T>` | `to`, `ms`, and `from` (default: the committed value, so nothing jumps as it starts), `easing`, `interpolate`, `interpolator`, as the `onTick` form's. |
| `TargetSpringOptions<T>` | `to`, `from` (as the tween's), `velocity`, `preset`, `stiffness`, `damping`, `mass`, `restThreshold` (default `0.01`). |
| `TargetPhysicsOptions<T>` | The spring's, with `to?: T | null`: `null` or absent coasts on its velocity. |
| `TargetDecayOptions<T>` | `velocity` (required), `from`, `friction` (default `0.95`, in (0, 1); 1 throws a `RangeError`, since a coast on a target has to stop), `threshold` (default `0.5`). |

- **A spring, physics, or decay on a target** needs damping and mass above 0, and stiffness above 0 to reach `to`,
  each finite; else an `Error` at the call. `setTarget` to a value needs stiffness above 0.
- **Values are checked at the call.** `to`, `from`, and `velocity` must be the target's count of finite numbers;
  else an `Error`, and nothing starts.
- **With no `onTick`**, a tween is not ticked until its end, and a spring not until blits says it can have landed.

`checkTargetTween(target, { to, from?, ms })` and `checkTargetSpring(target, { to, from?, preset?, stiffness?,
damping?, mass? })` throw where `animator.tween` or `animator.spring` on `target` would refuse those options, and
start nothing: for a caller that writes something of its own, such as a history entry, only once the move can run.

### Offsets add

An animation with a destination commits it as it starts (`set(to)`), and its voices carry the **offset**: what is
left between the value it shows and that destination. The target shows the committed value plus the sum of every
running animation's offset, so several on one target add.

- **A second animation bends the first.** A tween to `b` started while one to `a` runs commits `b`; the first
  goes on contributing what it has left toward `a`, which shrinks to nothing, so the motion curves toward `b`.
- **A tween's last frame** hands `onTick` exactly `to`; it leaves with nothing to commit, since `to` is committed
  already. Played back to its start, it commits its start.
- **A spring** commits `to` and lands when it is within `restThreshold`; what is left under the threshold is
  dropped.
- **A coast** (`decay`, or `physics` with no `to`) has no destination: its voice is how far it has gone, which it
  commits when it stops. `setTarget(null)` on a spring commits where the spring had brought it, and a coast
  carries the rest; `setTarget(value)` commits `value`, and the voices shift back so nothing jumps.
- **Angles and rotations** are offset the short way round; rotations compose rather than add.

### Leaving never moves the value

Cancel, `cancelKey`, `cancelAll`, an interrupt, and `target.stop()` all commit where the animation stood, so the
value on screen stays: what the animation had left to travel goes into the committed value. Under a hold, the part
of an animation's offset that shows on top of the hold (see "A hold over a move") instead waits beside the holds,
on screen, until the last hold leaves, when it is committed, or an animation with a destination takes it up. Only
`stop({ commit: false })` and `release({ commit: false })` let the value move, falling back to the committed one.
A setter that throws as an animation commits still takes the animation off the target.

### Interrupting

An animation started with a `cancelKey` that a running animation holds interrupts it, as [§8.2](02-the-animator.md)
describes: the older one is reported as `interrupt`, commits where it stood, and the newer one starts from the value
that shows. With `interrupt: 'target'`, only holders on the same target are interrupted, so independent targets can
share a key; with `false`, the new one takes the key and adds, and `cancelKey`, `pauseKey`, and `isActive` reach
them all.

A spring, physics, or decay that interrupts under its `cancelKey` (with `interrupt` not `false`) and is given
no `velocity` starts at the
velocity of what it interrupted on its target: blits' `replaces` hands the interrupted voices on that target to the
new spring, and a run on the compositor under the key hands over its velocity. A `velocity` given in the options
wins. A tween carries no velocity.

## Holds

`animator.hold<T>(opts: HoldOptions<T>): HoldHandle` shows a value on a target in place of its committed one until
released or canceled.

| `HoldOptions` field | Default | Meaning |
|---|---|---|
| `target` | required | The target. |
| `value` | required | A `T`, or `() => T` read each frame. A plain value is read as the hold starts and at `touch()`, and costs a frame nothing. |
| `weight` | `1` | Its share among the target's holds, 0 to 1: a number, or a function read each frame. |
| `axes` | every axis | `AxisRef<T>[]`, resolved by `target.axisIndexes` as the hold starts. The other axes are left to the target's other holds and its committed value. |
| `composite` | mixed | A `HoldComposite`: `'replace'` or `'add'`. See below. |
| `cancelKey`, `interrupt`, `label` | none, `true`, none | As on `OnTarget`. An interrupted hold commits what it showed, which the new one then stands in for. |

| `HoldHandle` member | Meaning |
|---|---|
| `touch()` | A function-form `value` or `weight` changed outside a frame, or an object `value` was written in place: show it now. |
| `release(opts?)` | Ends the hold. By default commits what it showed, so the target stays; `{ commit: false }` leaves the committed value alone and the target falls back to it. |
| `cancel()` | As `release()`. |
| `pause`, `resume`, `setTimeScale` | Change nothing: a hold has no clock. |

**How holds combine.** Holds on one target are folded in the order they joined:

| `composite` | Effect |
|---|---|
| unset | Mixed with its neighbors as alternatives. Each axis takes `w / max(1, total)` of each hold's distance from the committed value, so their weighted average shows and whatever the weights leave short of 1 is the committed value's. Weights are clamped to 0..1. |
| `'replace'` | Lays over every hold that joined before it; at weight 1 it hides them. |
| `'add'` | Adds `value`, as an amount in the target's axes, scaled by its weight, onto what the holds before it show; the committed value shows through. |

- **Angle axes** meet at the direction the holds average to, the short way round.
- **Rotation blocks** fold through blits' quaternion role, every hold an alternative there whatever its
  `composite`. A hold whose `axes` cover part of a block throws an `Error`: name all four axes or none.
- **A `value` or `weight` function that throws** as a frame reads it retires the hold as an `error`; from the throw
  on it weighs nothing.
- **A hold refuses at the call** where the value is not the target's shape, an axis name is unknown, or another
  animator moves the target.

**Release commits what showed.** The committed value moves, on the hold's axes only, so the target shows what it
did with the hold gone. An `'add'` hold's release moves it by what the hold added. Where the other holds leave the
committed value under 1% of an axis, keeping the picture exactly would fling the committed value far off, so the
release eases into committing this hold's own value. When the last hold leaves, what waited beside the holds is
committed.

### A hold over a move

A hold stands in for the committed value, and an animation's destination is already in the committed value, so a
hold covers an animation's **move**: the shift its destination made. A coast, a push (`setVelocity`), or the part
of a tween or spring that starts away from the committed value (`from`) is not part of the committed value, and
shows on top of the holds. A hold at weight `w` lets `1 - w` of a move show. Releasing a hold that covered a share of
a move commits what showed, and the move goes on only as far as it was showing: the share the hold covered goes
with it.

## Target tables

`createTargetTable<S extends ShownArray = Float64Array>(opts: TargetTableOptions<S>): TargetTable<S>` keeps many
like values as rows of numbers in flat arrays, for thousands of particles, dots, or vertex colors where a target
apiece costs a read apiece. Each row is a target, so it tweens, springs, coasts, and holds like any other, and
every row's value on screen is in `shown` after each frame, filled in one pass with no call per row.

| `TargetTableOptions` field | Default | Meaning |
|---|---|---|
| `axes` | required | Numbers per row: a whole number, at least 1; else an `Error`. |
| `shown` | `Float64Array` | The `ShownArray` constructor for `shown`. `Float32Array` for a painter that uploads it: the table fills it each frame, with no copy. Rows are summed in double precision and rounded once. |
| `capacity` | `64` | Rows to make room for at first, a whole number (else an `Error`). The table grows past it. |
| `set(row)` | none | Called after `row` is committed: by `set`, by an animation starting on it, and by one canceled on it. |
| `show()` | none | Once a frame, after the animator has filled `shown` for the rows it moves. |

| `TargetTable` member | Meaning |
|---|---|
| `axes`, `size` | Numbers per row; rows in use. |
| `committed` | Every row's committed value, row `r` at `r * axes`. A new array once the table grows, so read it from the table each time; write through `set`. |
| `shown` | Every row's value on screen, laid out as `committed`: current after each frame and whenever read between frames. A new array once the table grows. |
| `add(value)` | Adds a row and answers its index, reusing a removed row's first. Throws, adding nothing, for a value that is not `axes` numbers. |
| `remove(row)` | Stops what moves `row` and frees it. |
| `set(row, value)` | Commits `value`; a moving row keeps what its animations have left on top. |
| `target(row)` | Row `row` as a `Target<number[]>`, the same one on every call. |

`remove`, `set`, and `target` throw for a row not in use. Once a row is removed its old target is dead: using it
throws, and a row added later at that index gets a target of its own.

### `holdRows`

`animator.holdRows(opts: HoldRowsOptions): RowsHoldHandle` holds rows of a table at values and weights the caller
writes into flat arrays: a hold on each row, as `hold` would put there, with no function asked for any of them, and
one entry on the animator's table for all of them.

| `HoldRowsOptions` field | Default | Meaning |
|---|---|---|
| `table` | required | A `TargetTable<ShownArray>`. |
| `rows` | every row in use as it starts | `ArrayLike<number>` of rows to hold. |
| `weight` | `1` | Each row's starting weight, 0 to 1. |
| `axes` | every axis | Axes of each row, by index. |
| `cancelKey`, `label` | none | As on `hold`. |
| `interrupt` | `true` | A boolean: `false` takes the key without canceling its holders. There is no `'target'` form. |

`RowsHoldHandle` is a `HoldHandle` with `values` (a `Float64Array` laid out as `table.committed`; each held row
starts at its committed value) and `weights` (a `Float64Array`, row `r` at `r`). Both are new arrays once the
table grows. Write either in place and call `touch()`.

- A row not in the table, or moved by another animator, refuses the whole call before anything is interrupted.
- A row stopped through its target, or removed, is let go of, committing what it showed; once the last row is let
  go, the hold ends. `release()` and `cancel()` let go of every row, each committing what it showed.

## Element targets and the compositor

`createElementTarget<T>(opts: ElementTargetOptions<T>): Target<T>` is a target shown as an element's inline style.
Every animation works on it as on any target; one may also be handed to `Element.animate` and play off the main
thread.

| `ElementTargetOptions` field | Default | Meaning |
|---|---|---|
| `element` | required | A `StyledElement`: anything with `style.setProperty` and `animate`, such as an `HTMLElement` or `SVGElement`. |
| `style(value)` | required | The CSS a value shows as, an `ElementStyle`: camelCase properties as `Element.animate` takes them (`transform`, `opacity`), or custom properties (`--x`). A property one value's CSS names and a later one's leaves out is taken off the element. |
| `value` | one of the two | The starting value, which the target then keeps itself (`ElementTargetHeld`). The element shows it as the target is made, as it does `get()` where that is given instead. |
| `get`, `set` | one of the two | Keep the value yourself instead (`ElementTargetKept`). Given together, and never with `value`. |
| `axes` | as `createTarget` | `TargetAxes<T>`. |
| `sampleRate` | `60` | Keyframes a second a handed-off run is sampled into. |

`ElementTargetOptions<T>` is the union of those two forms, sharing `ElementTargetBase<T>`, so the type refuses the
shapes below too. It throws an `Error` for `get` without `set` or the reverse, for neither `value` nor `get`, or for
`value` beside `get` and `set`, and a `RangeError`
for a `sampleRate` that is not positive and finite.

**`compositor`**, on any target form of `tween`, `spring`, `physics`, or `decay`:

| `CompositorMode` | Effect |
|---|---|
| `'off'` (default) | Always on the main thread. |
| `'auto'` | Handed off wherever the rules below allow; otherwise run on the main thread. |
| `'require'` | Handed off, or an `Error` naming the rule that refused it. |

**A run is handed off only where:**

- its target was made by `createElementTarget`, and `element.animate` is a function;
- it has no `onTick`;
- the target has no rotation blocks;
- the target has no hold, nothing waiting beside its holds, and is not a table row;
- nothing else moves the target, unless the run interrupts all of it under its `cancelKey`, and no other animator
  moves it;
- every property `style` answers is in `COMPOSITOR_PROPERTIES`: `transform`, `translate`, `rotate`, `scale`, and
  `opacity`;
- a tween's `ms` is above 0 and finite, and a spring or coast does not start at rest.

**How a run plays.** Its destination is committed as it starts, as on the main thread (a coast commits where it
stops). Its motion, a pure function of its own clock, is sampled at `sampleRate` into at most 600 keyframes,
dropping samples that sit within 0.2% of an axis's range of the straight line between their neighbors, and played as
`element.animate(frames, { duration, fill: 'both', easing: 'linear' })`. The animator keeps the browser animation
on its own clock: pause, time scale, a turn backward, and a seek of an outside clock re-place it, as does a drift
past 0.5 ms. A spring or coast still moving after 60 s is handed off for 60 s and carried on on the main thread.
`target.read()` answers the run's motion where its clock stands, `animator.live()` marks it `compositor: true`,
and `setTarget` and `setVelocity` resample it.

**Taking a run back.** A new animation or a hold on the target, or `target.commit` takes the run back to the main
thread; `target.stop` cancels it, committing where it stands. Going forward, a spring or coast carries on as physics from where it stands at the speed
it had, and a tween along the rest of its path; going backward, either runs its path back to its start. The
continuation holds the run's `cancelKey` without interrupting, so the key reaches it, and from then on it adds to
whatever else moves the target. While a taken-back run plays backward, `setTarget` and `setVelocity` throw.

**What it buys and costs.** A handed-off run plays off the main thread. It costs sampling the whole run up front, gives up `onTick`, and runs alone on its target. Past a few
thousand elements the compositor can be the slower path, by a margin that depends on the machine and on how busy
the main thread is, which is why the default is `'off'`.

## Read from

In `packages/animator`: `README.md`, and in `src/`: `index.ts`, `react.ts`, `types.ts` (the `Animator`
interface), `target.ts`, `targetTypes.ts`, `axisNames.ts`, `targetTable.ts`, the head of `tableMoves.ts`, and
`elementTarget.ts`; in `src/engine/`: `offsets.ts`, `offsetTween.ts`, `offsetPhysics.ts`, `carried.ts`,
`checks.ts`, `decay.ts`, the doc comments of `offsetMath.ts`, `targetRead.ts`, `axes.ts`, `parks.ts`, and
`context.ts`, `holds.ts`, `holdAnimation.ts`, `holdRows.ts`, `holdFold.ts`, the head of `holdStore.ts`, the
interrupt path of `table.ts` and `core.ts`, and the dispatch in `animatorApi.ts`; in `src/engine/handoff/`:
`eligible.ts`, `start.ts`, `takeBack.ts`, `handoffs.ts`, `run.ts`, and the doc comments of `motion.ts`
(2026-12-13).

Not yet covered here, and still to be read from the source: how a hold folds and shows a table's rows in its pass
(`holdStore.ts` past its head, `tableMoves.ts` past its head, and `targetTable.ts`'s `pass`), the tween and spring
voices (`tweenVoices.ts`, `springVoices.ts`) that split an offset into its move and the rest, and the timeline
track holds that `animatorApi.ts` opens through `openHold`, which belong to
[§8.4](04-timelines-and-clips.md).
