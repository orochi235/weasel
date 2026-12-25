---
packages: [animator]
---

# 8.2 The animator

An **animator** owns a set of running animations and advances them together, once a frame. It knows nothing of a
scene: each animation either hands its value to the caller's `onTick` each frame, or moves a target, where several
animations on one target add. Every animation gets an `AnimationHandle` to cancel, pause, or rescale it, and the
animator offers the same over everything it runs, by `cancelKey` or all at once. Under it, blits, the animation
kernel, plays each tween and spring as voices and sums them.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/animator` | `createHostedAnimator`; `createSlew` and `slewToward`; `axesOf`; the types `Animator`, `AnimationHandle`, `PhysicsHandle`, the option types below, `AnimatorEvent`, and `LiveAnimation`; and everything §8.3, §8.4, and §8.7 cover. | No React. |
| `@weasel-js/animator/react` | `useAnimator` and `UseAnimatorOptions`. | React (`>=18`), an optional peer the root entry does not need. |

The package depends on `@weasel-js/clock`, `@weasel-js/geom`, `@weasel-js/paint`, `@weasel-js/react`, and
`@weasel-js/registry`, and takes `@msb235/blits` (`^1.11.0`) as a required peer. Its manifest's `weasel.tier` is
`base`.

`createLoop`, `createTweenLoop`, `createStagger`, and `createTimeline` are not exported: they take seams only an
animator supplies, so loops, staggers, and timelines are reached through `animator.loop`, `animator.tweenLoop`,
`animator.stagger`, and `animator.timeline`.

Neighbors: a clock to run the animator on is [§8.1](01-clocks.md). The target forms of the primitives,
`createTarget`, `animator.hold` and `holdRows`, target tables, element targets, and the compositor are
[§8.3](03-targets-and-holds.md); `animator.timeline` and clips,
[§8.4](04-timelines-and-clips.md); moving a scene node's pose (`tweenPose` and the camera),
[§8.5](05-animating-a-scene.md); rigs, [§8.7](07-rigs-and-skins.md).
How a shown value stands in for a committed one is [§3.15](../03-the-scene/15-overrides.md), and the paint loop and
`useVisibleRaf` are [§4.4](../04-drawing/04-the-paint-loop.md). The guide teaches the animator in
[Chapter 41](../../41-time-and-the-animator.md).

## The frame loop

`useAnimator(opts?: UseAnimatorOptions): Animator` makes the animator for a component. One frame loop drives every
animation it owns, and everything still running is canceled on unmount, which also clears its `colorOverrides` and
`trimOverrides`. A canceled animation commits where it stands, except one no frame has shown yet: that one leaves its
target's committed value as it started it. So under React's Strict Mode, whose remount runs no frame, an effect that
starts a tween with a `from` leaves the document as a single mount does.

| `UseAnimatorOptions` field | Default | Meaning |
|---|---|---|
| `clock` | none | A `ClockHandle` ([§8.1](01-clocks.md)) to run on instead of a loop of its own. See "On a clock". |
| `now` | `performance.now`, else `Date.now` | Test seam: ms since some epoch, on the same origin as the frame timestamps. Unused with a `clock`. |
| `requestFrame` | `requestAnimationFrame` | Test seam. |
| `cancelFrame` | `cancelAnimationFrame` | Test seam, paired with `requestFrame`. |

- **The loop runs on `useVisibleRaf`**, in its `'update'` phase, naming no element: it stops while the document
  is hidden, and the time spent hidden is charged to no animation.
- **It sleeps when nothing changes.** A frame asks for the next only while some animation changes from frame to
  frame, or a callback queued for after the ticks is waiting. Asleep, the animator's clock stands still, so the
  idle time is charged to nothing; a new animation seeds it from `now()`, and its first frame advances it by the
  wait since then.
- **One frame**, at timestamp `t`: advance the animator's clock by the time since the last frame, times
  `|timeScale|` (0 while paused); advance blits by the same; tick each animation that has something to do, in the
  order they registered; run the supervisors' frame callbacks; show the targets; then call the `onTick`
  subscribers. An animation registered during a frame first ticks on the next.
- **A tick that throws** is logged, and that animation alone is retired and reported as `error`; the rest of the
  frame goes on.
- **After unmount**, a tick that still fires is the sign that cleanup was bypassed: in development the first one
  logs an error, and every animation then ends.

### On a clock

Given `clock`, the animator advances when the clock moves, so the clock's pause, rate, seeking, and visibility
gating govern it, and the host's `useClockLoop` syncs it. Its own loop then only shows a change made between the
clock's frames, at the time the clock stands. A move back plays every running animation backward over the
difference (see "Running backward"); one that ended meanwhile, at its end or back at its start, does not come back.
Switching onto or off a clock charges the gap between the two clocks to nothing.

### Without React

`createHostedAnimator(host: AnimatorHost): HostedAnimator` is the same animator on frames the caller runs: in a
render worker sent each frame's time by the page, or any loop outside a component.

| `AnimatorHost` member | Meaning |
|---|---|
| `now()` | Now, on the clock the host's frame times are on. |
| `requestFrame()` | Something is running: run a frame. |
| `cancelFrame?()` | Nothing is running any more. Default: nothing. |

| `HostedAnimator` member | Meaning |
|---|---|
| `animator` | The `Animator`. |
| `tick(t)` | One frame at time `t` on the host's clock. |
| `follow(t, rate)` | One frame at time `t` of an outside clock playing at `rate`. Where `t` went back since the last, or stands still at a negative `rate`, the animations play backward over the difference. |
| `suspended()`, `resumed()` | The host's frames stop, and come back, for time nobody sees, which is charged to no animation. |
| `dispose()` | Cancels everything and clears the override registries. A frame after it does nothing, and an animation started after it is canceled at the next microtask. |

`tick` and `follow` throw a `RangeError` on a time or rate that is not finite.

### Control over everything

| `Animator` member | What it does |
|---|---|
| `pause()`, `resume()`, `isPaused()` | Freeze and resume the animator's clock, and every animation on it. |
| `setTimeScale(scale)`, `timeScale()` | Multiply every animation's rate by `scale`; each handle's own scale multiplies on top. Below 0 plays every one backward. |
| `cancel(handle)` | `handle.cancel()`. A target stays where it stands, with no jump. |
| `cancelKey(key)` | Cancels every animation holding `key`. |
| `cancelAll()` | Cancels everything and stops the frame loop. |
| `pauseKey(key)`, `resumeKey(key)` | Pause or resume each animation holding `key`. |
| `setTimeScaleByKey(key, scale)` | Sets the own time scale of each animation holding `key`. |
| `isActive(key?)` | Whether any animation is running; with `key`, any holding it. |
| `isTicking()` | Whether an animation's own tick is running, so a write from inside one (an `onTick` that sets a pose) can tell and write through rather than start an animation that fights it. |
| `onTick(cb)` | `cb()` once a frame while anything runs, after the frame's animations ticked and its targets were shown: for a repaint from a channel such as `colorOverrides`, whose writes ask for none. Returns the unsubscribe. |
| `keepAlive(onCancel?)` | Keeps the loop running, and `onTick` firing, until the returned function is called. `onCancel` hears the entry end by that function or from outside (`cancelAll`). |
| `colorOverrides`, `trimOverrides` | Per-node color and stroke-trim registries that `<SceneCanvas animator>` paints; cleared on unmount. |

A time scale that is not finite throws an `Error`, here and on every handle.

**`cancelKey`.** An animation started with a `cancelKey` that another running animation holds interrupts it: the
older one is retired, reported as `interrupt` before the newer one's `start`, and its voices play on until the
newer one has cued its own, so a spring can take them over (see "blits underneath"). Loops and staggers hold their
key on the composite, so `cancelKey`, `isActive`, and the per-key calls reach them.

### `AnimationHandle`

Every primitive returns one. Pausing and rescaling act on the animation's own clock, apart from the animator's.

| Member | Meaning |
|---|---|
| `id` | A number the animator issued, rising. |
| `cancel()` | Idempotent; nothing once finished. Skips `onDone`. |
| `pause()`, `resume()`, `isPaused()` | Its own pause. Idempotent. |
| `setTimeScale(scale)` | Its own rate: 1 normal, 0 holds it still, below 0 plays it backward. |
| `timeScale()` | Its own scale; 1 once it has finished. |

`PhysicsHandle<T>` adds `setTarget(to: T | null)`, which retargets mid-flight (`null` turns it into a coast), and
`setVelocity(v: T)`, which replaces its velocity in T-units per second.

## Primitives

Each primitive has two forms. The one here hands each frame's value to `onTick` and commits nothing; the form
with a `target` moves a target, adds to what else moves it, and commits its destination as it starts
([§8.3](03-targets-and-holds.md)).

**Values.** A spring, physics, or decay moves a number, an array of numbers, or a plain object of numeric fields,
with at least one axis (`axesOf` answers how a value maps to the flat numbers blits moves, or `null`). `to` and
`velocity` take `from`'s shape; anything else throws an `Error` at the call. A tween moves the same shapes with a
straight lerp of each number, and any other value through `interpolate` or `interpolator`.

### `tween`

`tween<T>(opts: TweenOptions<T>): AnimationHandle` runs from `from` to `to` over `ms`, shaped by an easing.

| Field | Default | Meaning |
|---|---|---|
| `from`, `to` | required | The ends. |
| `ms` | required | Duration. 0 or less ends on the first tick; `Infinity` never ends; `NaN` throws a `RangeError`. |
| `easing` | `easeOutQuad` | A `KeyEasing`: an `EasingSpec` (a name, a bezier, or a function), or one of blits' data forms (`steps`, `linear`). |
| `interpolate` | lerp of each number | `(from, to, t) => T`, called each frame. Required where `T` is not a numeric shape, or `to` is not in `from`'s shape; else an `Error` at the call. |
| `interpolator` | none | `(from, to) => (t) => T`, built once at the start, for setup worth hoisting. Wins over `interpolate`. |
| `onTick` | required | `(value: T) => void`, once a frame. |
| `onDone` | none | Runs once it ends on its own. |
| `onCancel` | none | Runs in place of `onDone` when it is canceled by any route, or retired for a throw. |
| `cancelKey` | none | See "`cancelKey`". |
| `label` | none | Names it in `watch` and `live`. |

**How it ends.** Its last `onTick` gets exactly `to` (exactly `from` played backward), whatever the easing answers
there, and `onDone` follows. A tween canceled from that last `onTick` never completes.

### `spring`

`spring<T>(opts: SpringOptions<T>): AnimationHandle` runs until the value settles on `to`, so it absorbs an
initial velocity rather than restarting from a fixed duration.

| Field | Default | Meaning |
|---|---|---|
| `from`, `to` | required | Start and destination. |
| `velocity` | zero in `from`'s shape | Initial velocity, T-units per second. |
| `preset` | none | `'gentle'`, `'wobbly'`, `'stiff'`, or `'slow'` from geom's `SPRING_PRESETS`. Another name throws. |
| `stiffness` | preset's, else 170 | Must be above 0 to reach `to`. An explicit value wins over the preset's. |
| `damping` | preset's, else 26 | 0 or more. |
| `mass` | preset's, else 1 | Above 0. Each constant must be finite; else an `Error`. |
| `restThreshold` | `0.01` | It has landed when both its distance from `to` and its speed are under this, each a length across the value's numbers. |
| `onTick`, `onDone`, `cancelKey`, `label` | | As for `tween`. |
| `interpolate` | | Deprecated: no spring reads it. |

**How it ends.** Each number springs on its own, so an underdamped spring overshoots. The frame it lands on hands
`onTick` exactly `to`, then `onDone` runs.

### `physics`

`physics<T>(opts: PhysicsOptions<T>): PhysicsHandle<T>` is a spring and a coast as one animation, either becoming
the other through the handle. Its fields are `spring`'s, with `to` optional: given, it pulls toward it; `null` or
absent, it coasts on its velocity with no spring force, and a coast lands on its speed alone, under
`restThreshold`. A coast that starts below the threshold ends on its first frame. `setTarget` to a value needs
stiffness above 0 and throws otherwise. A `setTarget` or `setVelocity` from inside its own `onTick` keeps it
running toward where it was sent.

### `decay`

`decay<T>(opts: DecayOptions<T>): AnimationHandle` coasts from `from` at `velocity`, slowing each second: what a
flick-to-pan leaves behind. It runs as `physics` with no destination, stiffness 0, mass 1, and damping
`-ln(friction)`, so the velocity after `t` seconds is `velocity * friction^t`.

| Field | Default | Meaning |
|---|---|---|
| `from`, `velocity` | required | Start, and velocity in T-units per second. |
| `friction` | `0.95` | Velocity multiplier per second, in (0, 1]; else a `RangeError`. At 1 it coasts on for good, and the target form refuses it. |
| `threshold` | `0.5` | It ends once its speed, a length across the value's numbers, is below this. |
| `onTick`, `onDone`, `cancelKey`, `label` | | As for `tween`. |

### `loop`

`loop(factory: LoopFactory, opts?: LoopOptions): AnimationHandle` repeats a child animation.
`LoopFactory` is `(iteration: number, next: () => void) => AnimationHandle`: the factory starts pass `iteration`
and must wire the child's `onDone` to call `next`, or the loop stalls after one pass.

| `LoopOptions` field | Default | Meaning |
|---|---|---|
| `count` | `Infinity` | Passes: a whole number or `Infinity`; anything else throws a `RangeError`. 0 finishes at once. |
| `onDone` | none | Runs when it reaches `count` on its own, never on cancel. |
| `cancelKey`, `label` | none | Held by the loop itself. |

- **The handle reaches the child.** Pause, resume, and time scale go to the pass in flight and every later one;
  cancel stops the pass in flight and every later one.
- **Each pass's `next` acts once**, and only while that pass is the latest started: a second call, or one from a
  pass the loop has already moved past, does nothing.
- **A cancel while a pass is starting**, from a `start` listener say, cancels what that pass's factory returns,
  with the cancel's options.
- **A pass that leaves without calling `next`**, canceled or retired for a throw, cancels the loop on the next
  frame.
- **A factory that throws** cancels the loop and whatever that pass had started, and the throw goes on: to the
  caller for pass 0, and to whatever called `next` for a later one. A factory that returns another animator's
  animation is an `Error`, treated the same way, and so is one that returns the loop's own handle, or a live loop
  whose passes in flight lead back to it, since neither could ever advance. A ring that passes through a stagger
  is allowed, as it may still end by `next`.

### `tweenLoop`

`tweenLoop<T>(opts: TweenLoopOptions<T>): AnimationHandle` is `loop` over a `tween`. It takes `from`, `to`, `ms`,
`easing`, `interpolate`, `onTick`, `onDone`, `cancelKey`, `label`, and `count` (as `loop`'s), and:

| `direction` | Each pass |
|---|---|
| `'restart'` (default) | `from` to `to`. |
| `'reverse'` | `to` to `from`. |
| `'alternate'` | Even passes `from` to `to`, odd ones `to` to `from`. |

### `stagger`

`stagger(items, delay, factory, opts?): AnimationHandle` starts one animation per item, each offset by its delay;
`stagger(items, delay)` without a factory answers a `StaggerBuilder`.

- **`StaggerDelay`** is a number, giving item `i` the delay `i * delay` ms, or `(index) => ms`, the delay itself,
  asked for every index before any item starts. A delay that is not finite throws a `RangeError`. An item whose
  delay is 0 or less starts during the call, one below 0 that far into its animation.
- **The items are read as the call starts**, so a factory that changes the array changes nothing; a sparse array's
  holes are no items. No items finishes at once.
- **The delays run on the animator's clock**, not the wall's: a pause, a time scale, or a hidden page holds or
  stretches the waiting items along with the running ones.
- **The handle** cancels the waiting items and the running ones; pause, resume, and time scale reach the running
  ones and hold the waiting ones. It ends once every item's animation has ended.
- **A factory that throws** cancels the stagger and everything its items started, and the throw goes on. A factory
  that returns another animator's animation is an `Error`, treated the same way, as is one that returns its own
  stagger or a stagger waiting on it, directly or through others: none of them could ever end.

`StaggerOptions` is `{ cancelKey?, label? }`, held by the stagger itself. `StaggerFactory<TItem>` is
`(item, index) => AnimationHandle`.

| `StaggerBuilder` method | Runs per item |
|---|---|
| `each(factory, opts?)` | Any factory. |
| `tween(opts)` | `animator.tween`, with `from`, `to`, and `ms` each a value or `(item, index) => value`. |
| `spring(opts)` | `animator.spring`, with `from`, `to`, and `velocity` each a value or `(item, index) => value`. |

`tween` and `spring` take three shapes. Where the items are targets, each item's animation moves the item; with
`target` (one target, or one per item), it moves that; with neither, it hands values to
`onTick(value, item, index)`. That last form is not offered where the items are targets, or where their type is wide
enough to hold one (`unknown`, `object`, an interface a target satisfies), since a target among them would be moved:
name a `target`, or use `each`. A call that has none of the three throws an `Error`. `onDone` is `(item, index) => void`. A per-item option given as a function is always read as the
per-item form, so a `T` that is itself a function is given as `(item, i) => fn`. The per-item tweens hold no
`cancelKey` of their own, so each adds to whatever else moves its target.

### `watch` and `live`

These observe; they start nothing.

`watch(listener: AnimatorListener): () => void` delivers an `AnimatorEvent` synchronously as each thing happens to
any animation, composites and timelines included. With no listener attached, no event is built.

| `type` | When |
|---|---|
| `start` | Registered. A finished timeline that a seek or an edit revives starts again under the same id. |
| `end` | Finished on its own; delivered once every animation has ticked that frame, in registration order. |
| `cancel` | Stopped by its handle, `cancel`, `cancelKey`, or `cancelAll`. |
| `interrupt` | Stopped because `by` claimed its `cancelKey`; before `by`'s `start`. |
| `error` | Its tick threw, and it was taken off; in place of `cancel`, or after `end` when `onDone` threw. Also logged. |
| `lap`, `fire` | A looping timeline wrapped; an event track's event was crossed ([§8.4](04-timelines-and-clips.md)). |

Every event carries `animation`, an `AnimationInfo` of `{ id, kind, key?, label? }`, one object per registration.
`AnimationKind` is `'tween'`, `'spring'`, `'decay'`, `'physics'`, `'timeline'`, `'loop'`, `'tweenLoop'`,
`'stagger'`, `'keepAlive'`, or `'hold'`.

`live(): LiveAnimation[]` is a fresh snapshot of what runs now, in registration order, for a debug overlay: each
`AnimationInfo` with `paused` (on its own handle), `timeScale` (its own), `elapsed` (virtual ms on its clock),
`compositor` (`true` where the browser's compositor shows it), and `progress` (0 to 1, for a tween or a timeline).

### Colors

A color is moved as a flat array of RGBA floats in 0..1, the renderer's color space. The vertex color helpers tween
it through `interpolate`, which defaults to paint's `lerpColorArray` in the `interpolation` space (`'rgb'` unless
given); a spring moves each channel on its own, so an underdamped one overshoots `to`. Those helpers and the color
registry are named in the opening; how each paints is not covered here.

## Running backward

An animation plays backward when its rate goes below 0: its handle's `setTimeScale`, `setTimeScaleByKey`, the
animator's `setTimeScale` (which multiplies in), or a clock the animator runs on moving back. The animator's own
clock still only goes forward; backward is each animation's own rate, and a turn leaves every animation's clock
where it stands.

| Primitive | Played backward |
|---|---|
| `tween` | Ends at its start: its last `onTick` gets exactly `from`, then `onDone`. Held still or backward at its end, it is not done there. |
| `spring`, `physics`, `decay` | End where they started, or where last re-cued, with that value on `onTick`, then `onDone`. |
| `loop` | Starts each earlier pass at that pass's end, and ends at the start of pass 0, calling `onDone`. |
| `stagger` | Ends once every running item is back at its start; the items still waiting are never reached. |

- **Under the animator's negative scale**, an animation started meanwhile is at its start already and ends at once.
  Inside a loop run back, a pass starts at its end instead, as do a stagger's items there.
- **One with no end** (`ms: Infinity`) starts at its start all the same.
- **Once ended, it stays ended.** Turning forward again does not revive it.
- **The value at the start is held.** blits takes a voice out of its mix once its clock is back at 0, and the
  subject would then read as though it never ran. The animator puts the voice's first frame back each frame until
  the animation stops (`engine/rewinds.ts`). A spring played back past its start and forward again is cued afresh
  from its first frame once its clock reaches where it was cued.

## Slew

A **slew** is a value that follows another at a bounded rate. It runs on no animator and no frame loop: the caller
steps it.

`SlewRates` is `{ rise?, fall? }`: the most the value may change per second, in its own units, going up and going
down. A direction left out is unlimited, so the value jumps to a target on that side; `0` holds it. A rate that is
not `>= 0` throws a `RangeError`. A fast `rise` with a slow `fall` is an attack and release envelope.

| Function | What it does |
|---|---|
| `slewToward(value, target, dt, rates)` | One step: `value` moved toward `target` by at most that direction's rate times `dt` seconds, landing on `target` rather than passing it. A `dt` of 0 or less returns `value`. |
| `createSlew(options?)` | A `Slew` of `{ value, target, step(dt) }`. `options` is `SlewRates` plus `value` (default 0) and `target` (default `value`, so it starts at rest). Both fields are writable: set `target` to steer it, `value` to jump it. `step(dt)` advances `dt` seconds and returns the new value. |

The step is blits' `slewStep`.

## blits underneath

blits (`@msb235/blits`) is the animation kernel: voices, clocks, easing, and mixing. The animator
is becoming a front end over it, its start, cancel, and replace calls each turned into a blits schedule. Today
the values run in blits and the scheduling is still the animator's own.

| In blits | Still the animator's |
|---|---|
| Each tween, spring, and path is a voice: a blits `tween`, `spring`, or `patch` cued on a mix. A tween's start is queued and cued with the others at the next frame. | The table of animations: ids, registration order, `cancelKey` claims, events, and each animation's pause and time scale. |
| Voices on one subject are summed by the mix's channels: `sum`, `angle` for axes in radians (the short way round), and `quat` for rotation blocks, in a `vec`. One mix serves each axis layout, and each target table its own (`engine/lanes.ts`). | The animator's clock (`AnimatorClock`): elapsed virtual ms, time scale, pause, and direction, advanced by each frame's `tick` or `follow`, which hands blits the frame's time. |
| An animation's own clock, where it has voices, is its lead voice's clock, so a rate change, a pause, or a turn backward moves it with nothing integrated (`engine/voiceClocks.ts`). | The clocks of entries with no voices (loops, staggers, `keepAlive`, timelines, holds), kept as where they stood when the animator's clock read some time. |
| A spring's landing and how soon it can land, retargeting, pushes, and `replaces`, by which a spring cued under an interrupting key takes over the interrupted voices at their velocity. | Each animation's per-frame `tick`, which decides when it ends and calls `onTick`, `onDone`, and `onCancel`. |
| Waiting: an animation with nothing to do until a time sleeps on a silent blits voice with a `due` mark (`engine/timers.ts`). | Composition: `loop`, `tweenLoop`, and `stagger` are supervisors on the table, not blits schedules. |
| Easing: geom's named easings are blits `curve`s, and `KeyEasing`'s data forms go to `curve` directly. Slew is `slewStep`. | Holding a rewound voice at its start, and re-cueing a spring run forward past where it was cued. |

Holds fold through blits' layered roles, and timelines read blits' pass arithmetic and key patches; those are
[§8.3](03-targets-and-holds.md) and [§8.4](04-timelines-and-clips.md).

## Read from

In `packages/animator`: `package.json`, `README.md`, and in `src/`: `index.ts`, `react.ts`, `types.ts`,
`useAnimator.ts`, `useAnimatorOptions.ts`, `createHostedAnimator.ts`, `supervisor.ts`, `teardown.ts`,
`animatorEvents.ts`, `observe.ts`, `loop.ts`, `stagger.ts`, `staggerTypes.ts`, `slew.ts`, `colorInterpolate.ts`,
`colorArrays.ts`, and the option types of `colorHelpers.ts` and `colorCycle.ts`; in `src/engine/`:
`animatorApi.ts`, `core.ts`, `frame.ts`, `context.ts`, `table.ts`, `schedule.ts`, `roster.ts`, `timers.ts`,
`tweenAnimation.ts`, `tweenVoices.ts`, `springVoices.ts`, `physicsAnimation.ts`, `decay.ts`, `axes.ts`,
`rewinds.ts`, `voiceClocks.ts`, `codec.ts`, `parks.ts`, the head of `codecVoice.ts` and `lanes.ts`, and the
start of `offsetTween.ts` and `offsetPhysics.ts`. Beside them: `SPRING_PRESETS` in
`packages/geom/src/easings.ts`, `resolveKeyEasing` in `src/timeline/keyEasing.ts`, and the doc comment of
`packages/react/src/useVisibleRaf.ts` (2026-12-13).

Not yet covered here, and still to be read from the source: the vertex color helpers (`tweenVertexColors`,
`springVertexColors`, `staggerVertexColors`, `cycleVertexColors`, `rainbowVertexColors`, `solidVertexColors`) and
the color and trim override registries (`colorRegistry.ts`, `trimRegistry.ts`), which the ontology places nowhere
yet; and the compositor handoff under `src/engine/handoff/`, which belongs to
[§8.3](03-targets-and-holds.md).
