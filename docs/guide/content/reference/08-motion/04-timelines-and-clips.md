---
packages: [animator, core]
---

# 8.4 Timelines and clips

A **timeline** plays tracks against one playhead, in ms. A **sampled track** is keyframes, read as a pure function of
the playhead, which hands each value to `onTick`, holds it on a target, or both; an **event track** fires callbacks as
the playhead crosses them going forward; a **timeline track** nests another timeline, which may be windowed, sped
up, looped, or remapped. `animator.timeline` runs one as an animation, with seeking, looping, and live editing. A
**clip** is a timeline as JSON data: where a live timeline holds a target, an interpolation, a weight function, or an
event handler, a clip holds a name, and a **binder** turns the names back into live things.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/animator` | `sampleTrack`, `timelineEnd`, `nestedRun`, `resolveKeyEasing`, `isBlitsEasing`, `bindClip`, `toClip`, `rangeTimeline`; the types `Track`, `SampledTrack`, `EventTrack`, `TimelineTrack`, `Keyframe`, `KeyEasing`, `BlitsEasing`, `TimelineEvent`, `EventBooking`, `EventBookingHandle`, `TimelineClock`, `NestedTimeline`, `TimelineOptions`, `TimelineHandle`, `LengthReader`, `NestedRun`, `Clip`, `ClipTimeline`, `ClipTrack`, `ClipSampledTrack`, `ClipEventTrack`, `ClipTimelineTrack`, `ClipKey`, `ClipValue`, `ClipRemap`, `ClipBinder`, and `BoundClip`. | No React. |
| `@weasel-js/core` | `sceneClipTargets` and `SceneClipTargetsOptions`. | As core. |

`animator.timeline` is a member of the `Animator`, which `useAnimator` (`@weasel-js/animator/react`, needing React)
or `createHostedAnimator` (no React) makes; `createTimeline` itself is not exported. Nothing else on this page needs
React.

Neighbors: the clock an animator runs on is [§8.1](01-clocks.md); the animator's loop, its handles, and
`animator.watch` are [§8.2](02-the-animator.md); targets and holds, which a targeted track drives and its weight
blends through, are [§8.3](03-targets-and-holds.md). Pose targets on a scene are
[§8.5](05-animating-a-scene.md), the `rig:<name>` target is
[§8.7](07-rigs-and-skins.md), and Lottie and animated SVG files that become clips
or timelines are [§8.11](11-motion-from-files.md). Saving and loading a scene is
[§3.19](../03-the-scene/19-saving-and-loading.md). The guide teaches clips in
[Chapter 43](../../43-clips-rigs-and-skins.md).

## Tracks

`Track` is `SampledTrack<any> | EventTrack | TimelineTrack`, told apart by `kind`. Every track takes an optional
`label`. A track's end is its last key's or last event's `t` (0 when empty), or, for a nested timeline, its `at`
plus how long it plays in its parent's time (see "Nested timelines"), and no earlier than its window's finite out
point.

### Keyframes

`Keyframe<T>` is `{ t, value, easing?, handles? }`.

| Field | Meaning |
|---|---|
| `t` | Time within the track's timeline, in ms. |
| `value` | The value at `t`. |
| `easing` | A `KeyEasing`: shapes the approach **into** this key from the one before, so the first key's easing is never read. Default linear. |
| `handles` | blits' `KeyHandles`, `{ in?, out? }`: offsets, in the axes the track lerps in, of the control points the curve arrives by and leaves by. A segment with neither end's handle runs straight. Read only on a track of number lists, a lerped one or one on a target. |

`KeyEasing` is an `EasingSpec` from `@weasel-js/geom` (a built-in's name, `{ bezier: [x1, y1, x2, y2] }`, or a
function) or a `BlitsEasing`: blits' `steps` and `linear` data forms, as CSS's `steps()` and `linear()` are.
`isBlitsEasing(spec)` says whether a spec is one of blits' forms. `resolveKeyEasing(spec?)` answers the curve as
animation plays it, linear with none; it throws on a spec neither blits nor geom knows.

### Sampled tracks

`SampledTrack<T>` has `kind: 'sampled'` and `keys: Keyframe<T>[]`, sorted ascending by `t`. Give it `onTick`, a
`target`, or both.

| Field | Default | Meaning |
|---|---|---|
| `keys` | required | Sorted by `t`. Of keys sharing a time, the last in the array is the value at exactly that time. |
| `interpolate` | see below | `(a, b, u) => T`. |
| `interpolator` | none | An `InterpolatorFactory<T>`, built once per segment and cached. Wins over `interpolate`. |
| `onTick` | none | `(value: T) => void`, told each sampled value at any playhead. |
| `target` | none | A `Target<T>` to hold; see "Tracks on targets". |
| `weight` | `1` | Its share among the target's holds, as `HoldOptions.weight`: a number, a function, or keyframes on the track's own clock, held at the first before it and at the last after it. |
| `axes` | every axis | The target's axes it holds, by name or index, as `HoldOptions.axes`. |
| `composite` | mixed by weight | A `HoldComposite`, `'replace'` or `'add'`, as on a hold. |
| `pace` | the curve's own parameter | blits' `KeyPace` on a track of number lists: `'stop'` covers equal distance in equal time within each segment; `'path'` travels the whole path at one speed. |
| `targetName`, `interpolateName`, `weightName` | none | What the target, `interpolate`, and a function `weight` go by in a clip. `bindClip` sets them; `toClip` needs them. |

**How a value is made between keys**, in order of preference:

1. `interpolator`, then `interpolate`, if given.
2. On a `target`, the target's axes: each axis lerps on its own, an angle axis the short way round from the key
   before, a rotation block along the arc; every sample, a key's own included, is a value the axes built.
3. Otherwise, if every key's value is a number, a number array, or a plain object of numbers, all of the first key's
   shape, field by field. A key of another shape throws an `Error`.

A track with no way to make a value between keys throws an `Error` when sampled between two key times; before its
first key and after its last it answers those keys' values. A key on a target whose value is not the target's shape
throws an `Error` when the track is first sampled.

`sampleTrack<T>(track, t, segmentCache?): T | undefined` samples one track. It is pure, so any `t` in any order is
safe, which is what makes scrubbing free.

- **Answers `undefined`** for a track with no keys.
- **Before the first key** it answers the first key's value, **after the last** the last's; a `NaN` `t` answers
  the first.
- **At a key's exact time** it answers that key's value. Where the track builds its values (on a target, or lerped
  field by field) the answer is a fresh copy, so a caller changing it leaves the key alone.
- **`segmentCache`** holds what sampling builds from the keys: the blits key patch and the `interpolator`'s
  functions. Handed another track or a replaced `keys` array, it rebuilds; a key edited in place needs the cache
  dropped, which a timeline's `edit` does. With no cache, every call builds afresh.

### Event tracks

`EventTrack` is `{ kind: 'event', label?, events: TimelineEvent[] }`, sorted ascending by `t`. Give each event
`fire`, `book`, or both.

| `TimelineEvent` field | Meaning |
|---|---|
| `t` | Time within the track's timeline, in ms. |
| `fire(lateBy)` | Runs on the frame that crosses `t`, told how many ms behind the frame it was crossed: never negative, and measured against the duration on the loop seam. |
| `book(when)` | Runs up to the booking's `lookahead` before `t`, on a timeline with a `booking`, once per crossing, with the booking clock's time the edge lands at. See "Booking events ahead". |
| `name`, `data` | What the event goes by in a clip, and anything JSON holds to carry with it. |

### Nested timelines

`TimelineTrack` puts a `NestedTimeline` (`{ tracks, duration? }`) into its parent at `at` ms. The parent evaluates
it; a child is not registered with the animator, and `loop`, `autoplay`, `onDone`, and `cancelKey` have no meaning
below the root.

| Field | Default | Meaning |
|---|---|---|
| `at` | required | Where its time 0 falls in the parent's time. |
| `timeline` | required | The `NestedTimeline`. Its `duration` defaults to its tracks' end; below 0 is 0; `NaN` throws a `RangeError`. |
| `window` | none: plays throughout | `[in, out)` in the parent's time, as a Lottie layer's in and out points. Outside it no track of it is sampled, its events neither fire nor book, and its targets are let go. |
| `shown` | none | A `Target<number>` held at 1 inside `window` and 0 outside it, to hide what does not exist then. `shownName` is its name in a clip. |
| `rate` | `1` | Its clock's rate against its parent's, as a blits voice's `rate`. Below 0 plays it backward from its end. |
| `loop` | one pass | Passes the parent plays, as a blits voice's `loop`: `true` for good, `n` that many. |
| `remap` | none | A blits `Remap`: each pass plays its `window` of the child's own time (default all of it) along `curve` over `length` ms, so it can play a slice, freeze, reverse, or scrub, as a Lottie precomp's time remap does. |

- **Unretimed** (no `rate` other than 1, no `loop`, no `remap`), the child's clock is the parent's less `at`, held
  to the child's `duration`; with no `duration` it is not held.
- **Retimed**, its clock stands where blits would play a voice cued with that `rate`, `loop`, and `remap`: its first
  frame before `at`, its last past its passes. It is pure, so a nested timeline scrubs in any order.
- **How long it plays in its parent**: its own length unretimed; retimed, its passes at its rate, where a loop for
  good counts one pass, since it does not lengthen its parent. A rate of 0 holds its first frame for its own length.
- **Played backward with a loop for good**, a nested timeline has no end to start from, and sampling it throws a
  `RangeError`.
- **Events** fire only where the child's clock runs forward: a pass that runs its clock back, as a reversed window
  or a curve that turns back does, fires nothing.
- **Leaving the window**: before `in` its sampled tracks let go of their targets as a track before its first key
  does; past `out` the targets keep what they showed.

`timelineEnd(timeline, length?)` answers where a `NestedTimeline` ends: its `duration` read through `length`, else
its last track's end. `length` is a `LengthReader`, `(duration: number) => number`; the default refuses `NaN` with a
`RangeError` and raises a negative duration to 0.

`nestedRun(track, length?)` answers how a nested timeline plays in its parent's time, for a view that draws its keys where
they play: the `length` of all its passes, where its own clock starts and ends the first one (`from`, `to`), and its
`speed`, below 0 where it runs backward.

## `animator.timeline`

`animator.timeline(opts: TimelineOptions): TimelineHandle` registers a root timeline as one animation, so its
playhead follows the animator's clock and answers `pause`, `setTimeScale`, `cancelKey`, and the animator-wide
controls of [§8.2](02-the-animator.md).

| `TimelineOptions` field | Default | Meaning |
|---|---|---|
| `tracks` | required | The `Track[]`. |
| `duration` | the tracks' end | ms. Below 0 is 0; `NaN` throws a `RangeError`. |
| `loop` | `false` | Passes: `true` endless, `false` one, `n` that many. A count that is not a whole number throws a `RangeError`, here and in `setLoop`. |
| `autoplay` | `true` | `false` registers it held at 0 until `resume()`. |
| `onDone` | none | Called when playback reaches the end of its last lap, or played backward reaches 0. |
| `cancelKey` | none | Any new animation passed the same key cancels this one. |
| `label` | none | Names it in `animator.watch` events and `animator.live()`. |
| `booking` | none | An `EventBooking`: books each event's `book` against a clock the timeline does not own. |

`TimelineHandle` is an `AnimationHandle` (`id`, `cancel`, `pause`, `resume`, `setTimeScale`, `timeScale`,
`isPaused`) with:

| Member | Meaning |
|---|---|
| `seek(t)` | Moves the playhead. Fires no event at any depth; an event exactly at `t` fires when playback next advances. Samples the tracks at `t` at once, so a target they hold shows the new value before `seek` returns. A `t` before 0 lands on 0, one past `duration` on `duration` unless laps are left, when it lands in a later lap. A `t` that is not finite throws a `RangeError`. |
| `setLoop(loop)` | Sets the loop policy: `true` forever, `n` passes counting the one under way, `false` stops at `duration`. It does not restart a timeline parked at its end; `seek(0)` and `resume()` do. |
| `loop()` | The policy as it stands: `true`, `false`, or the passes left counting the one under way, which falls as passes end. |
| `time()`, `duration()` | The playhead and the duration, in ms. |
| `tracks()` | The live `tracks` array. |
| `edit(fn)` | Runs `fn`, then recomputes the duration, drops cached interpolators, samples the tracks where the playhead stands, and notifies. Every change to the tracks goes through it: a keyframe edited outside it goes on interpolating toward its old value, with no error. |
| `subscribe(cb)` | Called after each `edit`. Answers an unsubscribe. |
| `subscribePlayback(cb)` | Called when playback changes other than by time passing: `pause`, `resume`, `seek`, `setTimeScale`, `setLoop`, a cancel, and the playhead reaching its end. Answers an unsubscribe. |
| `isCanceled()` | Whether `cancel`, its `cancelKey`, or `cancelAll` canceled it. A canceled timeline never plays again, and its `isPaused` keeps reporting the playback last asked for. |
| `advancing()` | Whether the playhead moves on its own: not canceled, paused, at a zero rate, or stopped at the end it plays toward. The animator-wide pause is not counted. |
| `playsBackward()` | Whether it plays toward 0: its own time scale's sign (`-0` is backward), turned around while the animator plays everything backward. |

### A frame

Each frame the playhead follows the timeline's clock, taking any laps it crosses, and is held within
`[0, duration]`. Then, in order:

1. Every sampled track is sampled at the playhead, at every depth, and each targeted track's hold is placed or
   moved. A handler then reads the current frame's values.
2. Events crossed are fired (forward playback only), the outgoing lap's tail first after a wrap.
3. Events within the booking's lookahead are booked.
4. At the end it plays toward, `onDone` runs once. If `onDone` seeked or lengthened the timeline, it plays on;
   otherwise it leaves the animator's table and lets go of its targets.

A finished timeline is off the animator's table, so it holds no frame loop open. A `seek`, an `edit` that lengthens
it, or `resume` or `setTimeScale` turning it toward the end it stands away from puts it back, under the same id.

- **Looping.** At each lap's end the playhead starts the next. A frame that skips whole laps fires the outgoing
  lap's tail and the lap it lands in, and nothing of the laps between. Played backward, the playhead runs back
  through the laps it took to the start of the first.
- **A held playhead** (rate 0) fires nothing; what it sits on fires when playback moves.
- **A handler that seeks** ends the frame's crossings; playback goes on from where it landed.
- **A frame that throws** in a track's `onTick`, an event's `fire`, or a hold's weight function retires the
  timeline as an `error`, as any animation whose tick throws ([§8.2](02-the-animator.md)).
- **`animator.watch`** reports each crossing as a `fire` event, with the track, its `path` of track indexes from
  the root down, the event, and `lateBy`, and each wrap as `lap`.

### Tracks on targets

A sampled track with a `target` holds it through the animator's holds ([§8.3](03-targets-and-holds.md)), with the
track's `weight`, `axes`, and `composite`. A function `weight` is read each frame; a number or keyframes
are read only when the playhead moves.

| Playhead against the track's keys | The target |
|---|---|
| Before the first key | Left alone: a hold already there is released without committing. |
| From the first key to the last | Shows the sampled value in place of its committed one, with what an animation on it shows apart from its destination added on top. |
| Past the last key | Keeps the value: it is committed, and the target is free for others to move. |

- **A timeline that finishes or is canceled** lets go of every target, each committing what it shows.
- **An edit** that changes a track's `target`, `weight`, `axes`, or `composite` reopens its hold; a target the track
  no longer names keeps what it shows. A track an edit removes or empties lets go, committing.
- **One track object listed twice**, or one nested timeline reached through two places, is two runs, each with
  its own hold.

### Booking events ahead

`EventBooking` hands an event's `book` a time on another clock, so a consumer on that clock (an `AudioEngine` from
`@weasel-js/audio` is a `TimelineClock`, and its `VoiceHandle` an `EventBookingHandle`) lands it at its true
sub-frame time.

| Field | Default | Meaning |
|---|---|---|
| `clock` | required | A `TimelineClock`: `{ now(): number }`, in ms. |
| `lookahead` | `100` | How far ahead of the playhead to book, in clock ms. An event first reached later than this, after a long frame, books late. |
| `maxLate` | `Infinity` | An event first reached more than this many clock ms after its edge is skipped rather than booked late. |

- **`when` is never earlier than** the clock's `now()`.
- **A returned handle is stopped** if a pause, seek, rate change, loop change, edit, or cancel invalidates the
  booking before the clock reaches `when`; the event is booked again wherever playback next reaches it. A booking
  with no handle stands.
- **The mapping** from the frame clock onto the booking clock is smoothed each frame and resynced when a read lands
  more than 50 ms off; a pending booking that a rate change or resync moves by more than 1 ms is retracted and
  booked again.
- **An event with `book` on a timeline with no `booking`** never books, and logs a warning once.
- **Inside a retimed nested timeline** events are booked pass by pass, up to 256 passes ahead per scan; inside a
  retimed timeline nested in another, an event is booked as it is crossed.
- **A `book` that throws** is logged, and the event has no booking.

## Clips

`Clip` is a timeline as data: what `JSON.stringify` writes, `bindClip` plays, and `toClip` reads back.

```json
{
  "version": 1,
  "duration": 1000,
  "tracks": [
    { "kind": "sampled", "target": "pose:card", "axes": ["x"],
      "keys": [{ "t": 0, "value": { "x": 0, "y": 0 } }, { "t": 1000, "value": { "x": 200, "y": 0 }, "easing": "easeOutCubic" }] },
    { "kind": "event", "events": [{ "t": 500, "name": "chime" }] }
  ]
}
```

| `Clip` field | Meaning |
|---|---|
| `version` | `1`, the only version understood. |
| `tracks` | `ClipTrack[]`: `ClipSampledTrack`, `ClipEventTrack`, or `ClipTimelineTrack`. |
| `duration` | ms; without one, its tracks' end; `null` for good, as JSON writes `Infinity`. |
| `loop` | Passes, as `TimelineOptions.loop`: `true`, `false`, or a whole count. |
| `ranges` | Named stretches, `Record<string, [start, end]>` in its time, as Lottie's markers with a duration. |

| Clip track | Differs from its live track |
|---|---|
| `ClipSampledTrack` | `target` and `interpolate` are names; `weight` is a number, a name, or keys; `axes` are names or indexes; keys are `ClipKey`s. No `onTick` or `interpolator`. |
| `ClipKey` | `value` is a `ClipValue` (a typed array held tagged, `{ __ta: 'f32', data: [...] }`, as `@weasel-js/geom` tags it); `easing` is a built-in's name, bezier points, or a `BlitsEasing`, never a function. |
| `ClipEventTrack` | Each event is `{ t, name, data? }`; `name` is required. |
| `ClipTimelineTrack` | `timeline` is a `ClipTimeline` (`{ tracks, duration? }`); `window`'s out may be `null` for never closing; `shown` is a name; `remap` is a `ClipRemap`, whose `curve` is an easing's name or shape, never a function. |

`ClipValue` is `number | string | boolean | null | ClipValue[] | object`: what JSON round-trips. An object's
`undefined` members are left out.

### `bindClip`

`bindClip(clip: Clip, binder: ClipBinder): BoundClip` answers the live timeline a clip describes, for
`animator.timeline`. `BoundClip` is a `NestedTimeline` with `loop` and `ranges`, so it spreads into
`TimelineOptions`. The bound tracks keep their names (`targetName`, `interpolateName`, `weightName`, `shownName`,
and each event's `name` and `data`), so `toClip` can write them back after an editor has changed them.

| `ClipBinder` member | Resolves |
|---|---|
| `target(name)` | A sampled track's `target` and a nested track's `shown`: answers a `Target`, or `undefined`. |
| `interpolate` | A record of `Interpolate` functions by name. |
| `weight(name)` | A named weight: a function read each frame, as a crossfade's is. |
| `event(name, data)` | What an event does: `{ fire?, book? }`. |

It throws an `Error`:

- **Before reading anything**, on a clip whose `version` is not 1, or with a field of the wrong type, naming where:
  a key or event whose `t` is before the one ahead of it, an easing name no built-in has, an easing blits refuses,
  a loop that is not a whole count, a range that is not two numbers, or timelines nested more than 1000 deep.
- **On a name** the binder does not resolve: a target, a `shown`, an interpolation, a weight, or an event.
- **On `axes`** with no target, or naming axes the target has not, rather than when the playhead first reaches the
  track.

A tagged typed array in a key's value is made the array again; a `null` duration or window out becomes `Infinity`.

### `toClip`

`toClip(timeline): Clip` writes a live timeline as a clip. Pass `{ tracks, duration, loop, ranges? }` as
`animator.timeline` took them, or `{ tracks: handle.tracks(), duration: handle.duration(), loop }` off a running
one.

- **Pass the `loop` the timeline was created with**: `handle.loop()` answers the passes left, not the count set. An
  endless count (`Infinity`) is written as `true`.
- **Without its duration**, a timeline that runs past its last track's end comes back as a clip that stops there.
- **Each track is written by the names it carries.** `bindClip` sets them; a track written by hand can set them
  too. A typed array in a key's value is written tagged; an `Infinity` duration or window out as `null`.
- **It throws an `Error`, naming the track**, on anything a clip cannot hold: an `onTick`; an `interpolator`; a
  target, `interpolate`, function weight, or `shown` without its name; an event with no `name`; a key value or event
  `data` JSON would not read back; an easing function that is not a built-in (name it or use bezier points); a
  remap curve that is a function; and a time, duration, weight, rate, loop count, handle, or range that is not
  finite.

### Ranges

`rangeTimeline(clip: BoundClip, name: string, opts?: { loop?, label? }): TimelineOptions` answers what
`animator.timeline` takes to play the range `name` of a bound clip: the clip as one nested track whose remap window
is the range. It plays `[start, end]` of the clip's time and stops, or with `loop`, counted as
`TimelineOptions.loop`, plays it over. A range whose end is before its start plays backward. A name the clip has no
range for throws an `Error`.

### Scene clip targets

`sceneClipTargets(scene, options?)`, from `@weasel-js/core`, answers a `ClipBinder['target']` over a scene. Any name
it does not know answers `undefined`, for a caller to resolve before or after it.

| Name | Target |
|---|---|
| `pose:<node id>` | That node's pose target, as `scenePoseTarget` answers it ([§8.5](05-animating-a-scene.md)). |
| `rig:<name>` | The `target` of the rig given under that name in `rigs` ([§8.7](07-rigs-and-skins.md)). A track over part of a rig names joints as its `axes`. |
| `data:<node id>.<field>` | The field `lenses` names, through `sceneDataTarget`. Either side may hold dots: the split is the one whose field is a lens and whose id is a node in the scene, and where two splits both are, the shortest field name wins. |

| `SceneClipTargetsOptions` field | Meaning |
|---|---|
| `rigs` | Rigs by the name a clip calls them: `{ target: Target<SkeletonPose> }` each. |
| `descriptor` | The `PoseDescriptor`, as `scenePoseTarget` takes it. |
| `lenses` | `DataLens`es by field name. Without it, `data:` names answer `undefined`. A field that is not plain numbers moves through its lens's own `axes`. |

## Read from

In `packages/animator`: `README.md`, and in `src/`: `index.ts`, `types.ts` (the `Animator` and `AnimationHandle`
interfaces), `animatorEvents.ts` (the `lap` and `fire` events), and the timeline path of `engine/animatorApi.ts`
and `engine/context.ts`; in `src/timeline/`: `index.ts`, `types.ts`, `sampleTrack.ts`, `keyEasing.ts`,
`targetStops.ts`, `trackHolds.ts`, `ranges.ts`, `length.ts`, `createTimeline.ts`, `playhead.ts`, `entry.ts`,
`nestedClock.ts`, `clockEstimate.ts`, `crossings.ts`, `fireEvents.ts`, `booking.ts`, `bookingPasses.ts`, `clip.ts`,
and `clipShape.ts`. In `packages/core/src/animation/`: `clipTargets.ts`, and the head of `dataTarget.ts`
(2026-12-13).

Not yet covered here, and still to be read from the source: blits' `Remap` and `KeyHandles` shapes and the exact
curve forms a remap takes (in `@msb235/blits`), and `scenePoseTarget` and `sceneDataTarget` themselves, which belong
to [§8.5](05-animating-a-scene.md).
