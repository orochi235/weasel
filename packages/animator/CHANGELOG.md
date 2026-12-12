# @weasel-js/animator

## 2.1.0

### Major Changes

- 9f88bd7: `spring`, `decay` and `physics` no longer take `add`, `subtract`, `scale` or `magnitude`.
  
  This is a breaking change. Each moves a number, an array of numbers or a plain object of numeric fields itself, and throws for any other value; drop the four helpers from each call. A `to` or `velocity` shaped unlike `from` now throws as well. Coming to rest is measured as a length across the value's numbers, as `Math.hypot` would. A value that is not numbers, such as a color string, needs to be animated as numbers and converted in `onTick`. The animator now needs `@msb235/blits` 1.5.3 or later.
  
  ```ts
  // before
  animator.decay<Pt>({
    from, velocity,
    add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y }),
    scale: (v, k) => ({ x: v.x * k, y: v.y * k }),
    magnitude: (v) => Math.hypot(v.x, v.y),
    onTick,
  });
  // after
  animator.decay<Pt>({ from, velocity, onTick });
  ```
  
  <!-- entry: rank=10 breaking api -->

### Minor Changes

- f1956d2: A clip can play for good: `duration: null` never ends it, and a nested track's window `[in, null]` never closes.
  
  `null` is what JSON writes for `Infinity`, so `toClip` writes an endless timeline's duration and a window closing at `Infinity` as `null`, and `bindClip` reads them back as `Infinity`. A clip whose nested track loops for good needs this to keep looping past its other tracks' end.
  
  <!-- entry: api -->
- 1e6aa72: A timeline track of number lists can travel a curve: a key's `handles` give the offsets of the control points
  it arrives and leaves by, so the segment between two keys runs as a cubic Bézier, and the track's `pace` keeps
  its speed even along it (`'stop'` within each segment, `'path'` over all of them). A clip carries both.
  
  <!-- entry: new api -->
- 69785dc: An animation can interrupt only what holds its `cancelKey` on its own target, with `interrupt: 'target'`.
  
  Targets that share one key no longer cut each other short: a spring started with `interrupt: 'target'` takes over the key's animations on its target, at their velocity, and leaves the rest running. `cancelKey`, `pauseKey`, and `isActive` still reach every holder. Tweens, springs, coasts, and holds on a target take it.
  
  ```ts
  animator.spring({ target, to, cancelKey: `slot:${id}`, interrupt: 'target' });
  ```
  
  <!-- entry: rank=0 api -->
- 12b9443: A target can turn as a quaternion: `rotations` on its axes names blocks that every animation, hold and timeline turns along the short arc.
  
  `TargetAxes.rotations` lists the first axis of each block of four that holds a unit quaternion `[x, y, z, w]`. An animation's offset on one turns the committed value (offset ⊗ committed) instead of adding to it, offsets compose by the Hamilton product, holds meet along the arcs between them, and a key track slerps.
  
  ```ts
  const pose = createTarget({
    get: () => node.pose,
    set: (p) => { node.pose = p; },
    // [x, y, z, qx, qy, qz, qw]
    axes: { count: 7, rotations: [3], to: (p) => [...p.position, ...p.rotation], from: (a) => toPose(a) },
  });
  ```
  
  A value or destination whose block is not unit length throws, and so does a hold whose `axes` name part of a block. A target with rotations never goes to the compositor.
  
  <!-- entry: rank=10 new api -->
- 0760628: `checkTargetTween` and `checkTargetSpring` throw where a tween or spring on a target would be refused, without starting it.
  
  Call one ahead of anything that must be written only once the move can run, such as a history entry recorded before the move commits its destination.
  
  <!-- entry: api -->
- eb728a6: `timelineEnd(timeline)` gives where a timeline ends, its `duration` or else its last track's end, the same answer the animator plays to; the `Timeline` ruler now draws nested timelines' runs from it.
  
  An optional second argument, a `LengthReader`, reads a stated duration in place of the default, which refuses `NaN`:
  
  ```ts
  timelineEnd(timeline, (d) => Math.max(0, d) || 0);
  ```
  
  <!-- entry: api -->
- 8f59182: A clip carries its timeline's loop: `toClip` writes `loop` and `bindClip` gives it back beside the tracks.
  
  ```ts
  const clip = toClip({ tracks: handle.tracks(), loop: handle.loop() });
  animator.timeline({ ...bindClip(clip, binder) }); // loops as it did
  ```
  
  <!-- entry: new api data -->
- a85ad72: A clip carries named `ranges`, and `rangeTimeline` plays or loops one by name.
  
  ```ts
  const clip = bindClip({ version: 1, tracks, ranges: { intro: [0, 1200], idle: [1200, 2400] } }, binder);
  animator.timeline(rangeTimeline(clip, 'idle', { loop: true }));
  ```
  
  <!-- entry: new api -->
- 2e833ea: Tweens, color animations, handoffs and core's rewind take an easing as a timeline key does, blits' `steps` and `linear` included.
  
  Each resolves its easing through `resolveKeyEasing`, so a curve given as blits data plays wherever a name, a bezier or a function already did.
  
  <!-- entry: api -->
- e47c86c: A hold or a timeline track can lay over the holds on its target before it, replacing them or adding onto them, instead of mixing with them by weight.
  
  `HoldOptions.composite`, `SampledTrack.composite` and `ClipSampledTrack.composite` take `'replace'` or `'add'`, named as Web Animations names them. A replacing hold shows over every hold that came onto the target before it, a weight under 1 letting them show through; an adding hold adds its value onto what they show, scaled by its weight, and its release commits what it added. Unset, holds mix by weight as before. Quaternion rotation blocks still mix every hold.
  
  ```ts
  animator.hold({ target: x, value: 10, composite: 'add' }); // x shows whatever is under it, plus 10
  ```
  
  <!-- entry: rank=5 new api -->
- a85ad72: A nested timeline can play faster, backward, looped, sliced, frozen or scrubbed in its parent, by a `rate`, `loop` and blits `remap`.
  
  Each means what it does on a blits voice, and a clip carries all three:
  
  ```ts
  { kind: 'timeline', at: 500, timeline: walk, rate: 2, loop: 3, remap: { window: [200, 800], curve: 'ease-in' } }
  ```
  
  The track is sampled as a pure function of the parent's playhead, so it scrubs in any order. Its events fire where its clock runs forward and are not booked ahead.
  
  <!-- entry: new api -->
- 851cea6: `setJointWeights` takes an `heir`, which takes what a point's only joint gives up as it is lowered. The point then follows the heir rather than snapping back to the joint.
  
  ```ts
  setJointWeights(skin, count, 'forearm', brushed, { heir: 'upperArm' });
  ```
  
  <!-- entry: fix api -->
- 989359c: `SpringOptions.interpolate` is marked `@deprecated`: no spring ever read it, so setting it had no effect. It goes at the next major.
  
  <!-- entry: fix api -->
- 6500d7b: A timeline handle says whether its playhead is moving on its own, with `advancing()`.
  
  It reads false while the timeline is paused, canceled, held at a zero rate, or stopped at the end it plays toward, including after a loop is turned on once the last pass ended. Code that implements `TimelineHandle` itself needs to add it.
  
  <!-- entry: api -->
- 698f11a: A timeline handle's new `isCanceled()` says whether it was canceled, by `cancel`, its `cancelKey`, or `cancelAll`.
  
  <!-- entry: api -->
- 8f59182: A timeline key can ease by blits' `steps` and `linear` easings, CSS's `steps()` and `linear()`, and a clip carries them.
  
  `Keyframe.easing` takes `{ steps, jump? }` and `{ linear: points }` as `@msb235/blits` defines them, beside a name, a bezier or a function; `resolveKeyEasing` gives the curve any of them stands for, and the curve editor draws them, and the timeline's easing picker shows one as a custom curve. `linear` needs a blits release that has it.
  
  <!-- entry: rank=5 new api -->
- d742cf3: `TimelineHandle.playsBackward()` says whether a timeline plays toward 0, its own time scale's sign taken with the animator's direction.
  
  <!-- entry: api -->
- 372a210: A nested timeline track takes a `window`, `[in, out)` in its parent's time, outside which none of its tracks is sampled and a `shown` target is held at 0 (1 inside), as a Lottie layer's in and out points do; a `Clip` carries both.
  
  ```ts
  { kind: 'timeline', at: 0, timeline, window: [500, 2000], shown: layerShown }
  // in a Clip: { kind: 'timeline', at: 0, timeline, window: [500, 2000], shown: 'layer.shown' }
  ```
  
  <!-- entry: new api -->

### Patch Changes

- 1dc354d: A spring at rest whose target or velocity is set from a loop's or stagger's frame callback, or while holds refold, gets the frame that checks where it lands, though nothing else is running.
  
  <!-- entry: rank=-5 fix -->
- f497833: A target or spring over an array keeps the axis count it started with when the caller later resizes the array it was read from, rather than emitting values of the new length or writing past its axes.
  
  <!-- entry: rank=-5 fix -->
- 73ac02e: `target.axisIndexes` and `jointAxes` now answer each axis once, where it is first named, so naming a joint and one of its own axes (`['knee', 'knee.rotation']`), or a joint twice, no longer lists an axis twice.
  
  <!-- entry: rank=-5 fix -->
- fdad37d: A tween started at its end to play backward, as a loop's pass run back is, plays back to its start rather than ending at `to`.
  
  <!-- entry: fix -->
- 90e58b3: A spring or coast on a target with `restThreshold: 0` and no `onTick` ends at its start when played backward, rather than never ending.
  
  <!-- entry: rank=-5 fix -->
- 033e4d8: `bindClip` refuses a clip whose `loop` is a count that is not whole, naming the field, rather than binding a clip that `animator.timeline` then throws on.
  
  <!-- entry: fix -->
- 53d057e: An animation started from a `cancel` report, a completion watcher, or a target's `show` during `cancelAll` gets its frames and plays.
  
  <!-- entry: fix -->
- 53d057e: `cancelAll` and a hosted animator's `dispose` stop the frame loop and clear overrides even when a target's setter throws.
  
  <!-- entry: fix -->
- c99c4ba: `animator.cancel(handle)` cancels the handle's own animation, never another of this animator's with the same id.
  
  <!-- entry: fix -->
- a68be5a: Dropping `useAnimator`'s `clock` option while animations run hands them to its own frame loop, rather than leaving them standing still until another animation starts.
  
  <!-- entry: rank=-5 fix -->
- 4d5a28f: Starting an animation between frames while only compositor runs play no longer pushes every animation ahead by up to a frame.
  
  <!-- entry: fix -->
- 389a9a4: A decay started with `from` on a held target starts at `from`, as a spring does, even with a stopped offset beside the hold.
  
  <!-- entry: fix -->
- 2932bdf: A `cycleVertexColors` cycle that an `animator.watch` listener cancels as it starts now removes its color override, rather than throwing and leaving the override painted.
  
  <!-- entry: rank=-5 fix -->
- e00e444: `cycleVertexColors` now paints a base whose length is not a whole number of RGBA anchors as it is, instead of painting NaN colors.
  
  <!-- entry: rank=-5 fix -->
- 04bee87: `tweenVertexColors` and `staggerVertexColors` now paint their path between the colors they were given, so a caller who edits its `from` or `to` array mid-tween no longer sees frames that disagree with where the tween ends.
  
  <!-- entry: rank=-5 fix -->
- 7446396: A color override target moved by a decay, a physics coast or a hold paints from its first frame, as a trim target already did, rather than showing the base colors until the animation ends.
  
  <!-- entry: rank=-5 fix -->
- df7beed: A compositor run on an animator whose `now` and frames keep their own clock plays in step with the animator.
  
  <!-- entry: fix -->
- 5f25115: `createElementTarget` now throws a `RangeError` for a `sampleRate` that is not a positive finite number, instead of handing the compositor a run of no keyframes.
  
  <!-- entry: rank=-5 fix -->
- 7dc66ab: `axesOf([])` returns null, as `axesOf({})` does, so `createTarget`, `spring`, and `decay` refuse an empty array as they refuse an empty object.
  
  <!-- entry: rank=-5 fix -->
- 813df82: `animator.isActive` answers false, and `animator.live()` leaves it out, for an animation that has ended, including from inside its own `onDone`.
  
  <!-- entry: rank=5 fix -->
- f2fdf4e: A tween with `ms: Infinity` started at its end, as a loop or stagger played backward starts its passes, starts at its start instead: one with a callback no longer sticks with NaN progress, and one on a target no longer throws.
  
  <!-- entry: rank=-5 fix -->
- c0455a4: An animation whose start throws because canceling the one it interrupts threw now leaves none of its voices or its clock running, rather than one of each per failed start.
  
  <!-- entry: rank=-5 fix -->
- 6ba706a: A tween or spring whose start throws because canceling what held its `cancelKey` threw no longer leaves its voice computed every frame.
  
  <!-- entry: fix -->
- 7b43f65: A hosted animator driven by `follow` starts an animation from idle where the followed clock stands, rather than playing it backward.
  
  The first frame after switching between `tick` and `follow` moves nothing.
  
  <!-- entry: fix -->
- f9261df: Taking a compositor run back to the main thread while it plays backward, by a commit, a hold, or a new tween on its target, keeps showing where it stands rather than flashing its destination for a frame.
  
  <!-- entry: rank=-5 fix visual -->
- 5a77631: A compositor spring taken back while playing backward throws on `setTarget` and `setVelocity`. Until it reaches its start they throw rather than doing nothing.
  
  <!-- entry: fix behavior -->
- 878966d: A compositor run whose target setter throws as it is canceled or ends still stops its browser animation and lets go of the target.
  
  <!-- entry: fix -->
- 107b6d8: A target whose animation another animator handed to the compositor refuses a new tween, spring, or hold without disturbing it.
  
  <!-- entry: fix -->
- 73d0ad5: A compositor run taken back to the main thread ends when its continuation there is canceled or throws, rather than staying active.
  
  <!-- entry: fix -->
- 87acc49: A compositor run started before the animator's first frame, on a host whose clock is not the document timeline, is placed at its start rather than at its end.
  
  <!-- entry: rank=-5 fix -->
- e557fee: A compositor run taken back from inside a loop playing backward carries on from where it stood. It no longer jumps to its destination.
  
  <!-- entry: fix -->
- 20ff5cd: A spring or coast handed to the compositor that is still moving after 60 s carries on on the main thread and stops where the same animation on the main thread would, rather than stopping short at 60 s.
  
  <!-- entry: rank=5 fix -->
- 698f298: A compositor run taken back to the main thread leaves the animator when its `onDone` throws, rather than staying active.
  
  <!-- entry: fix -->
- cb51e5d: A paused compositor run playing backward that is taken back to the main thread carries on backward to its start once resumed.
  
  <!-- entry: fix -->
- ee04d3b: A spring or coast handed to the compositor is sampled from blits' `solveSpring` and ends where the main thread's voice would land.
  
  <!-- entry: internal -->
- 224a2bd: A compositor tween or spring whose `style`, `interpolator`, or `easing` throws as its keyframes are made puts back the committed value it found.
  
  This holds for a spring's `setTarget` too, which keeps running toward its old destination.
  
  <!-- entry: fix -->
- ca5df16: A compositor spring ignores `setTarget` from its own `onDone`, as a main-thread spring does. The target no longer jumps to the new destination.
  
  <!-- entry: fix -->
- d8d1e38: A compositor run whose element target's `style` throws as it ends or is canceled still cancels its browser animation and frees the target, and the throw goes on to the caller.
  
  <!-- entry: rank=-5 fix -->
- db69730: A compositor run whose target setter throws as it is taken back ends there. It no longer stays active and reports a completion at its old end time.
  
  <!-- entry: fix -->
- 6de1f32: A run handed to the compositor stays in step with the animator when an outside clock driving it turns back at the same speed, rather than staying one frame out of place.
  
  <!-- entry: rank=-5 fix -->
- 7c07f44: A `hold` or `holdRows` call refused for its `axes` or `value` now leaves whatever holds its `cancelKey` running.
  
  <!-- entry: fix -->
- 98fcbb2: A `holdRows` hold ends once every row it held has been stopped or removed, and leaves `animator.live()` and its `cancelKey`.
  
  <!-- entry: fix -->
- 15a1a3b: A row held by two holds shows only the one left once the other is released with `commit: false`.
  
  <!-- entry: fix -->
- 48aaa89: A rows hold lets go of every row it holds when one row's setter throws as it commits, rather than keeping the rows after it held.
  
  <!-- entry: fix -->
- 1848ed4: A `holdRows` call that throws as it first shows its rows lets every row go rather than leaving them held with no handle to release.
  
  <!-- entry: fix -->
- 8d8edee: A disposed `createHostedAnimator` now cancels an animation started after `dispose()`, or by an observer of the cancels `dispose()` reports, instead of leaving it active with no frame to run it.
  
  <!-- entry: rank=-5 fix -->
- 8138b6f: `createHostedAnimator` now calls its host's `now` on the host, so a host written as a class whose `now()` reads `this` no longer throws or gives NaN frame times.
  
  <!-- entry: rank=-5 fix -->
- bb79bcc: No two animators on a page give an animation the same `id`, so a loop pass or stagger item that returns another animator's animation is always refused, never watched as an unrelated animation of its own.
  
  <!-- entry: rank=-5 fix -->
- 84c1001: A spring that interrupts its `cancelKey` takes over that key's voices through blits' `replaces`, at their velocity.
  
  <!-- entry: internal -->
- 4ce27ec: `setJointWeights` takes a NaN weight as 0, so the point keeps following its other joints instead of losing every weight.
  
  <!-- entry: fix -->
- fe91b3b: Time read off the animator while only compositor runs play is counted once, however many earlier-stamped frames arrive after the read.
  
  <!-- entry: rank=-5 fix -->
- 1f42131: An animation whose `onCancel` calls `cancelAll`, or that an `end` listener cancels as it finishes, no longer leaves the animator miscounting what runs, which froze later animations after their first frame.
  
  <!-- entry: rank=-5 fix -->
- c21af55: A target whose axes are one rotation reads and mixes its springs faster.
  
  <!-- entry: rank=0 perf -->
- 042605e: Canceling or pausing a loop reaches the pass in flight even when its factory called `next` before returning.
  
  <!-- entry: rank=-5 fix -->
- f3e770d: An `animator.loop` or `tweenLoop` whose pass is canceled, or retired because its `onTick` threw, is now canceled on the next frame, instead of staying active for good with no pass to advance it.
  
  <!-- entry: rank=-5 fix -->
- a91ad6f: `@weasel-js/animator` now needs `@msb235/blits` 1.11.0 or later, for `layered`, which folds a node's composited holds, and for keys that travel a curve.
  
  Upgrade blits beside it: `npm install @msb235/blits@^1.11.0`.
  
  <!-- entry: rank=5 behavior -->
- de066c2: `@weasel-js/animator` now needs `@msb235/blits` 1.8.2 or later, for `solveSpring`, the landing bound on a rotation, and rotations solved in blits' batched path.
  
  Upgrade blits beside it: `npm install @msb235/blits@^1.8.2`.
  
  <!-- entry: rank=5 behavior -->
- 16cde31: A tween playing backward that is paused at its end, or held at a time scale of 0, stays there rather than finishing at its destination.
  
  <!-- entry: fix -->
- 00e4a90: A target whose `publish` throws now has what moves it stopped, with the throw logged, rather than freezing every other animation.
  
  <!-- entry: fix -->
- 0ab644c: A tween, spring, or hold refused for another animator's target now leaves that target and the call's `cancelKey` alone.
  
  A target setter that throws as a tween or a spring starts no longer drops the offset a hold kept beside the committed value.
  
  <!-- entry: fix -->
- 39657ef: `useAnimator` makes its color and trim override registries once per mount, rather than building two it throws away on every render.
  
  <!-- entry: rank=-5 fix -->
- d8be1f3: A hold released while its target's setter throws still leaves the animator, so its `cancelKey` and `isActive` are free again.
  
  <!-- entry: fix -->
- 15be3a4: A trim override target that `release` or `clear` dropped throws when read, as its doc says and a dropped color target does, rather than returning the value it held.
  
  <!-- entry: rank=-5 fix -->
- 16188b6: A spring played back past its start and then forward again starts partway through the frame whose clock passes the point it was cued, so what that frame shows no longer depends on where frames fall.
  
  <!-- entry: rank=-5 fix -->
- 4266c99: A spring with `compositor: 'require'` refused for starting at rest now leaves whatever holds its `cancelKey` running.
  
  <!-- entry: fix -->
- 73112fc: A spring or a coast ends when blits says its voices have landed, under the same `restThreshold`. A coast stops at the point where it slowed under it.
  
  A spring on a target that runs as two voices, a move and a push or a `from` away from the committed value, now ends once each has settled within `restThreshold` rather than once their sum has, which can be a few frames apart.
  
  <!-- entry: rank=-5 behavior -->
- 4c8e068: A throw from the `publish` of a target that has just come to rest is logged rather than silently dropped.
  
  <!-- entry: fix -->
- 3ab703b: A rotation played backward to its start now holds its place among the other rotations on its target, so the orientation no longer jumps there when a rotation started after it is still running.
  
  <!-- entry: rank=-5 fix -->
- 90e9caf: A rotation played backward to its start shows its first frame as a unit quaternion, composed with the target's other rotations, rather than added to them component by component.
  
  <!-- entry: rank=-5 fix -->
- 25b98ca: A target whose `show` throws, and whose animations throw as they stop, no longer freezes every other animation.
  
  <!-- entry: fix -->
- b922d0c: `resolveSkeleton` and `toMat3` now build double-precision matrices, so a joint far from the origin keeps a small move instead of snapping to the float32 grid.
  
  <!-- entry: fix -->
- f67161e: `skinPath` measures a result with no origin that lands far from the origin from an origin of its own, so a skinned shape there keeps its fractional positions.
  
  <!-- entry: fix -->
- 59bd31d: `solveIk` without a `pole` keeps the bend direction a two-joint chain's input pose has, even when the target jumps to the other side of the elbow.
  
  <!-- entry: fix -->
- 4c65703: `solveIk` throws a `RangeError` on an `iterations` or `tolerance` that is NaN or negative, or an infinite `iterations`, rather than returning an unsolved pose.
  
  <!-- entry: fix -->
- f70b5cd: `axesOf` returns null for a sparse array such as `[1, , 2]`, so a target or spring over one is refused rather than moving `NaN` on the hole's axis.
  
  <!-- entry: rank=-5 fix -->
- e5ec8fb: A frame of `animator.spring` and `animator.decay` calls with `onTick` costs about a fifth of what it did.
  
  Each reads its value from blits' lane, and its motion only once it could be at rest.
  
  <!-- entry: perf -->
- 593853e: A target spring redirected with `setTarget` under a hold comes to rest at its new destination, as a fresh spring does.
  
  <!-- entry: fix -->
- 3615e43: A stagger whose factory returns a handle that has already ended counts that item done once, drops it, and still starts and runs its other items, played backward too.
  
  <!-- entry: fix -->
- 7736050: A stagger started at its end, as a loop played backward starts an earlier pass, starts every item at its end and runs them back, rather than ending at once having shown nothing.
  
  <!-- entry: fix -->
- 11c604c: A stagger canceled while its first items start, as by an item taking the stagger's own `cancelKey`, no longer calls its factory for the items after.
  
  <!-- entry: fix -->
- d22f042: A compositor run playing backward that is taken back to the main thread less than 1 ms from its start now runs back from where it stands, rather than jumping forward first.
  
  <!-- entry: rank=-5 fix -->
- d217f63: A compositor run taken back to the main thread now leaves `live()` once its host has unmounted, as every other animation does.
  
  <!-- entry: fix -->
- bb020df: A target animation or hold given an infinite value is refused as it starts, rather than showing NaN on its target.
  
  <!-- entry: fix -->
- 0af8cd5: A target tween whose `interpolator`, `interpolate`, or `easing` throws as it starts now leaves its target uncommitted and at rest.
  
  <!-- entry: fix -->
- f0df3ca: A target tween, spring, or hold canceled while the target's setter throws still lets go of the target, which comes to rest.
  
  <!-- entry: fix -->
- 71a3462: An animator back on its own frames after following an outside clock backward plays forward again.
  
  <!-- entry: fix -->
- 7148d06: An `edit` that changes where a nested timeline stops no longer books its standing events a second time on a timeline with `booking`.
  
  <!-- entry: fix -->
- 1cd18a9: An `edit` that shortens a timeline past its playhead brings its event firing back with the playhead, so events a later edit restores fire when playback crosses them, as their bookings already did.
  
  <!-- entry: fix -->
- 927cc1e: A timeline track lets go of its target when the target is stopped, its table row is removed, or its `show` throws.
  
  <!-- entry: fix -->
- 8f60875: A `seek` from a sampled track's `onTick` leaves every track showing the time it sought to; the tracks after the seeking one are no longer sampled again at the old time.
  
  <!-- entry: fix -->
- 1c29a81: A `seek` from a sampled track's `onTick` ends that frame's event firing as one from an event handler does: an event where it lands fires when playback next advances, and a frame that reached the end does not call `onDone` once the seek sends the playhead back.
  
  <!-- entry: fix -->
- 135885b: An event handler that pauses a timeline with `booking` stops it booking anything more that frame, so a cue just past the pause no longer sounds while it is paused.
  
  <!-- entry: fix -->
- c075a3d: A timeline that ends or is canceled lets go of every target it holds, and tells its playback listeners, even when one target's setter throws as it lets go; the throw still reaches whoever canceled.
  
  <!-- entry: rank=-5 fix -->
- 48c5b03: An event with `book` inside a nested timeline with a `rate`, `loop` or `remap` is booked for the clock's present as the playhead crosses it, on a timeline with `booking`, where before it never sounded.
  
  <!-- entry: fix -->
- 2f7053c: A finished timeline seeked back onto its end at a negative time scale plays backward from there, instead of finishing again on the next frame.
  
  <!-- entry: fix -->
- 2fd23a4: `setTimeScale` and `resume` on a finished timeline turned back toward the end it stands away from play it again: `setTimeScale(-1)` at its end plays it backward with no seek needed.
  
  <!-- entry: fix -->
- b6f9118: A nested timeline's `shown` target reads 0 while an enclosing timeline's window is closed, and keeps 0 when the timeline ends or is canceled there, as it does when its own window closes.
  
  <!-- entry: fix -->
- 5325f1f: A nested timeline track object listed twice in one `tracks` array holds its targets once for each listing, as two track objects sharing a timeline do.
  
  <!-- entry: fix -->
- 593ac2a: A sampled track of objects or number arrays hands `onTick` a value of its own at a key and outside its keys, so changing the sample no longer rewrites the keyframe.
  
  <!-- entry: fix -->
- b3f18d6: A finished timeline turned backward and forward again before a frame no longer calls `onDone` twice.
  
  <!-- entry: fix -->
- 4d24fc6: A tween whose `onDone` starts another tween under its `cancelKey`, or calls `cancelAll`, no longer has its `onCancel` called after its `onDone`.
  
  <!-- entry: rank=-5 fix -->
- 9c75e72: `useAnimator` clears its color and trim overrides on unmount even when canceling an animation throws, so a consumer holding either registry no longer reads stale overrides.
  
  <!-- entry: rank=-5 fix -->
- 44729bb: A tween, spring, coast or path keeps time on its blits voices, which its pause, time scale and direction pace at one rate.
  
  <!-- entry: internal -->
- 2db45af: A nested timeline seeked back to before its window lets go of what its tracks moved without committing it.
  
  <!-- entry: fix -->
- 59b317d: Starting an animation on a target and calling `cancelAll` before a frame no longer grows an internal queue by one entry, holding the target, each time.
  
  <!-- entry: fix perf -->
- 6af1787: `cancelAll` lets go of the targets its cancels took voices off, rather than keeping each one until a frame that never comes.
  
  <!-- entry: fix perf -->
- 8b96cb7: `toClip` refuses a key value or event data that contains itself with an error naming the track, rather than overflowing the stack.
  
  <!-- entry: fix -->
- 2802a12: `bindClip` refuses a clip whose keys or events on a track go back in time, naming the first one out of order.
  
  <!-- entry: fix -->
- dccd3ed: A stagger or loop canceled by a `watch` listener on its own `start` event starts none of its items or passes.
  
  <!-- entry: fix -->
- dccd3ed: A stagger or loop paused or rescaled by a `watch` listener on its own `start` event passes that on to the items it starts.
  
  <!-- entry: fix -->
- 653f1e0: A stagger item or loop pass that returns another animator's animation throws, naming the item or pass, and ends the composite.
  
  <!-- entry: fix -->
- 49a3761: A target tween of infinite duration with no `onTick`, played backward, completes at its start.
  
  <!-- entry: fix -->
- f4c4937: A tween with an infinite `ms` played backward completes at its start under `@msb235/blits` 1.9, which refuses an infinite tween length.
  
  <!-- entry: fix -->
- 2f57773: A `Float32Array` target table shows a row several animations move at once as their sum rounded once, as its target reads it.
  
  <!-- entry: fix -->
- 2037678: Releasing a hold with a commit, under holds that cover its target almost fully, moves the committed value a bounded, smooth distance.
  
  <!-- entry: fix -->
- 026fcf0: Releasing a target's last hold commits what a stopped animation left beside it, even when the setter throws on the release's own commit.
  
  <!-- entry: fix -->
- 430691a: A hold whose first read of its target throws lets go of the target, rather than freezing it under a hold nothing can release.
  
  <!-- entry: fix -->
- 16c72b9: A hold whose value throws as it is read weighs nothing from that read on, rather than showing its last value until the next frame.
  
  <!-- entry: fix -->
- 5083e48: `animator.hold` throws to its caller when its `weight` function throws as the hold starts, as it does for a throwing `value`, and starts no hold.
  
  <!-- entry: fix -->
- db5da03: `jointAxes` reads each name as a whole joint name, so a joint named `arm.rotation` beside `arm` answers its own five axes rather than throwing.
  
  <!-- entry: fix -->
- 103ba16: A stagger or loop that an outer stagger starts late keeps that lateness. Its first items start as far in as the outer item came due, and its delays count from then.
  
  <!-- entry: fix -->
- 1275adb: A spring or coast that hands values to `onTick` throws on a `NaN` or infinite `from`, `to`, or `velocity`, as one on a target does.
  
  The same holds for `setTarget` and `setVelocity`.
  
  <!-- entry: fix -->
- 96c1cfd: A spring or coast on a target with no `onTick`, landing after a `setTarget` or `setVelocity`, calls an `onDone` that throws once, rather than again at each later frame.
  
  <!-- entry: fix -->
- c00325a: A spring on a target whose hold was released mid-flight animates to a destination set after the release, rather than jumping there.
  
  <!-- entry: fix -->
- ead7dcf: Retargeting a spring on a held target keeps showing an offset a canceled animation left on top of the hold, rather than hiding it behind the hold.
  
  <!-- entry: fix -->
- 0a97f50: `setJointWeights` leaves out a point index that is not a whole number, as it does one past the path's end.
  
  <!-- entry: fix -->
- e0f3706: Skin weights near the largest a number holds skin, share, and edit as ordinary weights do, and stay finite.
  
  <!-- entry: fix -->
- bbc2170: Skinning and the weight edits read only a skin's own joints, never inherited ones. `skinPath`, `jointShares`, `setJointWeights`, and `dropSkinJoints` now agree on which joints a skin weighs.
  
  <!-- entry: fix -->
- c95fc3e: `skinPath` needs no motion for a joint whose weights are empty or all zero, such as one since removed, and leaves its points alone.
  
  <!-- entry: fix -->
- 7ffc9b1: `slewToward` and `createSlew` step through blits' `slewStep`.
  
  <!-- entry: internal -->
- 9571a47: `solveIk`'s documentation shows holding the result's `pose`, not the result itself, when weighting IK against an animated pose.
  
  <!-- entry: rank=-10 fix -->
- 4536309: `solveIk` folds a straight chain to reach a target that lies on the chain's own line, rather than leaving it straight.
  
  <!-- entry: fix -->
- a15b69e: `solveIk` turns a limit-bent chain as near to an out-of-reach target as the limit allows.
  
  <!-- entry: fix -->
- 3bb44c5: `solveIk` reaches a reachable target under a parent or chain joint scaled unevenly or sheared, rather than straightening the chain past it.
  
  <!-- entry: fix -->
- 31cb21b: `solveIk` throws a `RangeError` on an `iterations` that is not a whole number, rather than running more sweeps than it names.
  
  <!-- entry: fix -->
- b85e6b1: A spring hands `onTick` one value on the frame it lands, its destination, rather than that frame's sample and then the destination.
  
  <!-- entry: fix -->
- edbbbbf: A spring or coast given a `preset` that is not one of `SPRING_PRESETS`' names throws, rather than running on the default tuning.
  
  <!-- entry: fix behavior -->
- 035e6d5: A spring whose `onTick` calls `setTarget` or `setVelocity` on the frame it lands runs on to where it was sent, rather than completing at its old destination.
  
  <!-- entry: fix -->
- 2f5a302: An offset spring played backward past the start of one of its voices, then forward again, plays that voice's part again once the playhead gets back to where it was cued, instead of holding its first frame for the rest of the run.
  
  <!-- entry: fix behavior -->
- 1da247a: Canceling a stagger cancels every item it started even when one item's cancel throws; the throw still reaches the caller.
  
  <!-- entry: fix -->
- e2a8132: The stagger builder types a function option as the per-item form, as it runs it. Give a function-valued endpoint as `(item, i) => fn`.
  
  <!-- entry: fix -->
- ea4a67d: A stagger's items that come due between frames start as far in as they are late, so each keeps its own offset from the others.
  
  <!-- entry: fix -->
- 4c5ddf4: A stagger reads its items once as it starts. Over a sparse array it runs the items present and ends with them, and an item that changes the array no longer leaves it waiting forever.
  
  <!-- entry: fix -->
- a319aaf: The stagger builder's `onTick` form no longer type-checks over items that are targets. Those items are moved by their animations, so the options take the items' value type.
  
  <!-- entry: fix -->
- 15d356f: A stagger paused by one of its items as that item starts holds the other items due in the same frame until it resumes.
  
  <!-- entry: fix -->
- c41bd75: A target table gives back the memory and per-frame work a burst of overlapping holds on one row took, once those holds are released.
  
  <!-- entry: fix perf -->
- f82ab6c: A coast on a target whose first frame comes after it has settled hands `onTick` where it stopped before it completes.
  
  <!-- entry: fix -->
- f90e523: A target whose `get` or `axes.add` throws while a frame shows it has what moves it stopped, as one whose `show` throws does, and the frame carries on with every other animation.
  
  <!-- entry: fix -->
- 42ca4a5: An animation on a target refuses a sparse array, such as `new Array(2)`, as a `from`, `to`, or `velocity`, as it does any value that is not finite numbers.
  
  <!-- entry: fix -->
- 37a9aa7: A spring or coast whose target's setter cancels it during `setTarget` stays canceled, rather than leaving a voice running that no handle can stop.
  
  <!-- entry: fix -->
- c84ada6: A spring on a target settles only once its whole distance and speed are under `restThreshold`, rather than possibly up to twice it away.
  
  <!-- entry: fix -->
- eebdae7: A target table that has run past 2^31 frames still adds up every animation moving one row, rather than showing only the last.
  
  <!-- entry: rank=-5 fix -->
- 163d03e: A target tween given a `from` whose `interpolator` factory throws leaves the animation under its `cancelKey` running, as a plain tween does.
  
  <!-- entry: fix -->
- 76f96ed: A target tween under a hold whose `from` equals its `to` shows its `from` offset on top of the hold, decaying to nothing, rather than nothing at all.
  
  <!-- entry: fix -->
- 728b9da: A target tween reads its path's start, and its end when it starts there, once, before it takes the target, so a path that throws on a later read is retired without leaving the target owned.
  
  <!-- entry: fix -->
- a6c79ff: A target tween whose `interpolate` or `interpolator` returns a value with the wrong count of numbers, or one that is not finite, is retired with an error, rather than showing `NaN` on the target.
  
  <!-- entry: fix -->
- 802cc4e: A booked timeline whose `edit` replaces its options' `tracks` array books the new tracks' events and stops booking the old.
  
  <!-- entry: fix -->
- 0dbf5a4: A booked timeline played backward, then forward again, books the events it played back over, as it fires them.
  
  <!-- entry: fix -->
- 4370c50: An event track nested twice at the same time in a booked timeline books each placement's events, as it fires each.
  
  <!-- entry: fix -->
- 2de431e: Editing a track's last key once the playhead has passed it commits the new value to the track's target.
  
  <!-- entry: fix -->
- b83bcd6: An endless timeline stays endless when one frame advances it more laps than a number can count.
  
  <!-- entry: fix -->
- 290c0a7: `edit` and `seek` on a finished timeline sample its tracks where the playhead stands, calling `onTick` and committing the value to each target.
  
  <!-- entry: fix -->
- 880d21b: A timeline counts the passes its `loop` allows with blits' `passesOf`.
  
  <!-- entry: internal -->
- d9f8d96: A timeline's `loop`, and `setLoop`, throw a `RangeError` for a count of passes that is not a whole number.
  
  <!-- entry: fix -->
- 4f4f629: An event in a nested timeline reports `lateBy` in root ms behind the frame, including at a nested end and under `rate` or `loop`.
  
  <!-- entry: fix -->
- 62b3d80: An event with `book` inside a nested timeline with a `rate`, `loop` or `remap` is booked ahead, for each pass, where that pass crosses it, rather than a frame late as it is crossed.
  
  <!-- entry: rank=0 fix -->
- e670604: A seek that lands short of an event booked with no stop handle no longer books that event a second time.
  
  <!-- entry: fix -->
- 36ef796: A finished timeline given laps with `setLoop` and then seeked to its end plays on into its next lap, as a playing one does.
  
  <!-- entry: fix -->
- 3e1930a: A handler at the end of a looping timeline's lap reads the values of the frame that crossed it, not the frame before.
  
  <!-- entry: fix -->
- 36b1e3e: A sampled track on a target whose custom `axes.to` returns the value it is given no longer rewrites a key's angle while sampling it.
  
  <!-- entry: fix -->
- 9f180b5: A nested timeline fires an event at the last representable time before its window's out point.
  
  <!-- entry: rank=-10 fix -->
- 4e75e67: A nested timeline leaving its window lets go of its targets where it stands among the tracks, so a later track moving the same target in that frame keeps its value.
  
  <!-- entry: fix -->
- fdb3c3e: `toClip` writes a timeline or nested track with `loop: Infinity` as `loop: true` instead of throwing.
  
  <!-- entry: fix data -->
- f4b8dbd: `toClip` throws, naming the track, on a nested track's remap curve holding a point that is not finite, instead of writing it as `null`.
  
  <!-- entry: fix data -->
- f49bc07: A timeline's sampled track on a trim edge paints the edge while it holds it, before anything commits.
  
  <!-- entry: fix -->
- 9f88bd7: An undamped spring, a spring of stiffness 0 and a `decay` with friction 1 land where their motion puts them at any frame rate.
  
  These used to take an inexact Euler step. They now take blits' closed form, the path a damped spring already took, so an undamped spring costs what a damped one does: about 0.36 ms a frame at 1,000 springs, up from 0.05 (measured on teitou, 2026-11-26). The overhead above blits' own per-voice cost is filed in `docs/PERF.md`.
  
  <!-- entry: behavior -->
- Updated dependencies [235725e]
- Updated dependencies [6a0b9fb]
- Updated dependencies [9e13b92]
- Updated dependencies [dea21a1]
- Updated dependencies [c553274]
- Updated dependencies [b4fe694]
- Updated dependencies [8223ddb]
- Updated dependencies [c0e1cfd]
- Updated dependencies [003e22f]
- Updated dependencies [c0e1cfd]
- Updated dependencies [052fab1]
- Updated dependencies [46da93d]
- Updated dependencies [4ccd4a5]
- Updated dependencies [44d50d2]
- Updated dependencies [ec9c64d]
- Updated dependencies [45213e3]
- Updated dependencies [5b150cd]
- Updated dependencies [5afa705]
- Updated dependencies [d7c52a8]
- Updated dependencies [a30751b]
- Updated dependencies [c1d60f2]
- Updated dependencies [b5ba2e2]
- Updated dependencies [bd76124]
- Updated dependencies [9d8269b]
- Updated dependencies [4917835]
- Updated dependencies [e059bbf]
- Updated dependencies [4a7fc10]
- Updated dependencies [1c51903]
- Updated dependencies [1c51903]
- Updated dependencies [3efeb7f]
- Updated dependencies [6b5abc0]
- Updated dependencies [9ff3a3e]
- Updated dependencies [43d0401]
- Updated dependencies [65e2b59]
- Updated dependencies [d71e4d5]
- Updated dependencies [2470854]
- Updated dependencies [16858a5]
- Updated dependencies [bb6b3be]
- Updated dependencies [4a6cc81]
- Updated dependencies [0740007]
- Updated dependencies [972cf2f]
- Updated dependencies [a0e4a91]
- Updated dependencies [b8190a9]
- Updated dependencies [c82c5d1]
- Updated dependencies [c50e961]
- Updated dependencies [65067e1]
- Updated dependencies [519f4ef]
- Updated dependencies [1191132]
- Updated dependencies [9f56580]
- Updated dependencies [a0e4a91]
- Updated dependencies [f63b68f]
- Updated dependencies [5c19268]
- Updated dependencies [83f93c2]
- Updated dependencies [c75f303]
- Updated dependencies [13c71d8]
- Updated dependencies [b4999ad]
- Updated dependencies [f5b9e7c]
- Updated dependencies [08efae5]
- Updated dependencies [f76fb30]
- Updated dependencies [53e2f67]
- Updated dependencies [19b3165]
- Updated dependencies [56203c4]
- Updated dependencies [ba42c92]
- Updated dependencies [7ed67ce]
- Updated dependencies [4b5e5f8]
- Updated dependencies [130cf9f]
- Updated dependencies [a5daff9]
- Updated dependencies [5fedfa6]
- Updated dependencies [28d1e48]
- Updated dependencies [b4b8a8c]
- Updated dependencies [b6bfd02]
- Updated dependencies [bee2a8d]
- Updated dependencies [1764394]
- Updated dependencies [3e8ec2e]
- Updated dependencies [d8b07af]
- Updated dependencies [da389a7]
- Updated dependencies [461c521]
- Updated dependencies [c6fba43]
- Updated dependencies [f06144c]
- Updated dependencies [b1929ae]
- Updated dependencies [35b6e32]
- Updated dependencies [6fa569f]
- Updated dependencies [9396678]
- Updated dependencies [9be7c08]
- Updated dependencies [ae3be06]
- Updated dependencies [5b98948]
- Updated dependencies [be089d3]
- Updated dependencies [e9d713f]
- Updated dependencies [de074ec]
- Updated dependencies [33a1476]
- Updated dependencies [b01dabf]
- Updated dependencies [5829b22]
- Updated dependencies [9a35b0f]
- Updated dependencies [0ac2d74]
- Updated dependencies [ea41cab]
- Updated dependencies [a109a56]
- Updated dependencies [3a680c5]
- Updated dependencies [a2ba849]
- Updated dependencies [62f9a26]
- Updated dependencies [71d675e]
- Updated dependencies [9c9a951]
- Updated dependencies [36733f3]
- Updated dependencies [157f8a1]
- Updated dependencies [c161f4a]
- Updated dependencies [c03815c]
- Updated dependencies [0bbc3ab]
- Updated dependencies [2b489d7]
- Updated dependencies [91f9faf]
- Updated dependencies [071ee87]
- Updated dependencies [796cb56]
- Updated dependencies [6f83f7b]
- Updated dependencies [6f83f7b]
- Updated dependencies [6f83f7b]
- Updated dependencies [c2badc3]
- Updated dependencies [235ff32]
- Updated dependencies [a587725]
- Updated dependencies [c01741c]
- Updated dependencies [f70f267]
- Updated dependencies [e03b4a1]
- Updated dependencies [cb6d84c]
- Updated dependencies [cb6d84c]
- Updated dependencies [cb6d84c]
- Updated dependencies [b373545]
- Updated dependencies [75756cb]
- Updated dependencies [d5ec4f4]
- Updated dependencies [4ea0095]
- Updated dependencies [36cf150]
- Updated dependencies [6a2f6a7]
- Updated dependencies [a00865d]
- Updated dependencies [f5e8d80]
- Updated dependencies [cc788d9]
- Updated dependencies [22ee757]
- Updated dependencies [16c4db0]
- Updated dependencies [9a50754]
- Updated dependencies [0df3c3e]
- Updated dependencies [c70de5b]
- Updated dependencies [630b687]
- Updated dependencies [4190321]
- Updated dependencies [d75322b]
- Updated dependencies [365bd98]
- Updated dependencies [132d279]
- Updated dependencies [cb9e363]
- Updated dependencies [12edc09]
- Updated dependencies [0c6c5eb]
- Updated dependencies [593bcce]
- Updated dependencies [4ff3e21]
- Updated dependencies [6e58790]
- Updated dependencies [9151c78]
- Updated dependencies [ce220be]
- Updated dependencies [f11afe8]
- Updated dependencies [0330c79]
- Updated dependencies [89bd000]
- Updated dependencies [a422b8c]
- Updated dependencies [80cb16d]
- Updated dependencies [d269522]
- Updated dependencies [d742380]
- Updated dependencies [3419d10]
- Updated dependencies [9122e16]
- Updated dependencies [20fae43]
- Updated dependencies [d9f7690]
- Updated dependencies [90ae00b]
- Updated dependencies [d9b49c7]
- Updated dependencies [97009f1]
- Updated dependencies [97009f1]
- Updated dependencies [e20575a]
- Updated dependencies [3a2f55b]
- Updated dependencies [dd5cc9b]
- Updated dependencies [48c7907]
- Updated dependencies [fb2ce02]
- Updated dependencies [17af6d8]
- Updated dependencies [62c9b15]
- Updated dependencies [b3167a4]
- Updated dependencies [c6fd713]
- Updated dependencies [f2cc6e3]
- Updated dependencies [ea9cd5c]
- Updated dependencies [2e79549]
- Updated dependencies [8ccfc20]
- Updated dependencies [40548d2]
- Updated dependencies [d3d177e]
- Updated dependencies [47c7e5f]
- Updated dependencies [7951359]
- Updated dependencies [98b9e27]
- Updated dependencies [abd6b63]
- Updated dependencies [6ffedb8]
- Updated dependencies [7a13a3c]
- Updated dependencies [9aa5310]
- Updated dependencies [874ca3e]
- Updated dependencies [97009f1]
- Updated dependencies [4ddd970]
- Updated dependencies [2cbe717]
- Updated dependencies [6007b07]
- Updated dependencies [0a81c70]
- Updated dependencies [ef76a81]
- Updated dependencies [6a0e8ae]
- Updated dependencies [6f83f7b]
- Updated dependencies [80aa39b]
- Updated dependencies [585e046]
- Updated dependencies [1b31300]
- Updated dependencies [893ce2b]
- Updated dependencies [5b1e243]
- Updated dependencies [17af6d8]
- Updated dependencies [5f4e454]
- Updated dependencies [788050d]
- Updated dependencies [f91fb61]
- Updated dependencies [90080b7]
- Updated dependencies [df40058]
- Updated dependencies [9599b26]
- Updated dependencies [7ee1344]
- Updated dependencies [60c9b36]
- Updated dependencies [60c9b36]
- Updated dependencies [60c9b36]
- Updated dependencies [8987fc4]
- Updated dependencies [08971c3]
- Updated dependencies [6dec085]
- Updated dependencies [ce220be]
- Updated dependencies [93015b5]
- Updated dependencies [4d7167b]
- Updated dependencies [c2a38a8]
- Updated dependencies [37770de]
- Updated dependencies [abf0f92]
- Updated dependencies [9dc487b]
- Updated dependencies [b6faff4]
- Updated dependencies [5bbf9d0]
- Updated dependencies [946756f]
- Updated dependencies [a3d393a]
- Updated dependencies [8dd4da4]
- Updated dependencies [41914d5]
- Updated dependencies [7af0a0c]
- Updated dependencies [d269522]
- Updated dependencies [0639dd6]
- Updated dependencies [b15ae98]
- Updated dependencies [c424a2e]
- Updated dependencies [159efeb]
- Updated dependencies [0fc8159]
- Updated dependencies [839e36d]
- Updated dependencies [998a73a]
- Updated dependencies [575592b]
- Updated dependencies [579d213]
- Updated dependencies [19e93ae]
- Updated dependencies [f6f77a9]
- Updated dependencies [8daff61]
- Updated dependencies [a336b58]
- Updated dependencies [4b13bb9]
- Updated dependencies [395d783]
- Updated dependencies [bbb5adc]
- Updated dependencies [393cc0e]
- Updated dependencies [9684040]
- Updated dependencies [78da1db]
- Updated dependencies [e31536e]
- Updated dependencies [78da1db]
- Updated dependencies [5ada1f9]
- Updated dependencies [6dcdc06]
- Updated dependencies [8d428b1]
- Updated dependencies [92912e1]
- Updated dependencies [d16ac70]
- Updated dependencies [9e75cd0]
- Updated dependencies [f25cff4]
- Updated dependencies [3a7f4bf]
- Updated dependencies [aad3f67]
- Updated dependencies [c5ee7ad]
- Updated dependencies [80b332b]
- Updated dependencies [6e76552]
- Updated dependencies [167360d]
- Updated dependencies [c492462]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [290a71a]
- Updated dependencies [76886ea]
- Updated dependencies [35a4a6b]
- Updated dependencies [c0d1f3c]
- Updated dependencies [65d59fa]
- Updated dependencies [20eb327]
- Updated dependencies [69ce603]
- Updated dependencies [86f1d48]
- Updated dependencies [dc3859d]
- Updated dependencies [f949136]
- Updated dependencies [3da9177]
- Updated dependencies [5d224da]
- Updated dependencies [00c4092]
- Updated dependencies [97bb952]
- Updated dependencies [d29661c]
- Updated dependencies [15acb02]
- Updated dependencies [29c5220]
- Updated dependencies [47d6c8d]
- Updated dependencies [7efe4b8]
- Updated dependencies [083a89c]
- Updated dependencies [1f3a9b7]
- Updated dependencies [083a89c]
- Updated dependencies [6314f2e]
- Updated dependencies [6259627]
- Updated dependencies [7f91ea7]
- Updated dependencies [cfe0930]
- Updated dependencies [18ad12d]
- Updated dependencies [4531393]
- Updated dependencies [91f5e5f]
- Updated dependencies [b1ecf8f]
- Updated dependencies [e05aee4]
- Updated dependencies [c15e413]
- Updated dependencies [1a44c2c]
- Updated dependencies [8e2970c]
- Updated dependencies [b3b10f0]
- Updated dependencies [d813eee]
- Updated dependencies [fe38ed1]
- Updated dependencies [5bbf26c]
- Updated dependencies [5cbbf01]
- Updated dependencies [46a1b48]
- Updated dependencies [968e030]
- Updated dependencies [9d6399f]
- Updated dependencies [d1dc4fb]
- Updated dependencies [3cc8485]
- Updated dependencies [f13efec]
- Updated dependencies [97eb15e]
- Updated dependencies [24f2bc1]
- Updated dependencies [e41bac6]
- Updated dependencies [78fc979]
- Updated dependencies [25cf048]
- Updated dependencies [324c853]
- Updated dependencies [a4bb652]
- Updated dependencies [1a6730a]
- Updated dependencies [64fc9f3]
- Updated dependencies [764ae04]
- Updated dependencies [554d124]
- Updated dependencies [13b7e27]
- Updated dependencies [b80dc7e]
- Updated dependencies [fbd6490]
- Updated dependencies [19d9dc3]
- Updated dependencies [bf54bff]
- Updated dependencies [925e9ec]
- Updated dependencies [4103d3b]
- Updated dependencies [7765377]
- Updated dependencies [e4e101c]
- Updated dependencies [fec3874]
- Updated dependencies [504790e]
- Updated dependencies [7ff4a16]
- Updated dependencies [6a15034]
- Updated dependencies [4117acf]
- Updated dependencies [6f16a8e]
- Updated dependencies [66f9cf3]
- Updated dependencies [66f9cf3]
- Updated dependencies [39e4911]
- Updated dependencies [2219e4c]
- Updated dependencies [963f80a]
- Updated dependencies [4e54d9f]
- Updated dependencies [a463da7]
- Updated dependencies [94cee00]
- Updated dependencies [e83a409]
- Updated dependencies [9a44acc]
- Updated dependencies [ada8e30]
- Updated dependencies [b488045]
- Updated dependencies [675ad6e]
- Updated dependencies [33cce02]
- Updated dependencies [6ba27c8]
- Updated dependencies [398c296]
- Updated dependencies [4655dce]
- Updated dependencies [9a44acc]
- Updated dependencies [ada8e30]
- Updated dependencies [6f778ef]
- Updated dependencies [c92a311]
- Updated dependencies [1d920bc]
- Updated dependencies [de3542d]
- Updated dependencies [ca5c93a]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [d6d27f0]
- Updated dependencies [9aeda6d]
- Updated dependencies [247b809]
- Updated dependencies [864aa4c]
- Updated dependencies [3e5c8b8]
- Updated dependencies [2793449]
- Updated dependencies [537cbea]
- Updated dependencies [1638775]
- Updated dependencies [5587230]
- Updated dependencies [9dae067]
- Updated dependencies [10fcf1f]
- Updated dependencies [989d863]
- Updated dependencies [b35b43b]
- Updated dependencies [7d85f6f]
- Updated dependencies [5138c12]
- Updated dependencies [47a2b8e]
- Updated dependencies [51936dd]
- Updated dependencies [313bad9]
- Updated dependencies [bc6125c]
- Updated dependencies [b9beb68]
- Updated dependencies [f1a31e9]
- Updated dependencies [115e03f]
- Updated dependencies [63de226]
- Updated dependencies [d602000]
- Updated dependencies [d602000]
- Updated dependencies [37a38cf]
- Updated dependencies [caeb61c]
- Updated dependencies [5df1c40]
- Updated dependencies [786cd8f]
- Updated dependencies [c2ec8fd]
- Updated dependencies [733c24a]
- Updated dependencies [1ad64bc]
- Updated dependencies [018275c]
- Updated dependencies [ddbbc6c]
- Updated dependencies [63622eb]
- Updated dependencies [e9af366]
- Updated dependencies [daa6512]
- Updated dependencies [25af366]
- Updated dependencies [541416e]
- Updated dependencies [dc5b60e]
- Updated dependencies [a313f54]
- Updated dependencies [61145eb]
- Updated dependencies [9d874bd]
- Updated dependencies [d30e065]
- Updated dependencies [a77fd24]
- Updated dependencies [cb66fe9]
- Updated dependencies [e516fc9]
- Updated dependencies [391c11a]
- Updated dependencies [391c11a]
- Updated dependencies [56f739d]
- Updated dependencies [2794d43]
- Updated dependencies [f6c97c9]
- Updated dependencies [54d4d2c]
- Updated dependencies [0b941b2]
- Updated dependencies [753effe]
- Updated dependencies [753effe]
- Updated dependencies [008fc88]
- Updated dependencies [dcc91d2]
- Updated dependencies [3adb100]
- Updated dependencies [e8ae8fa]
- Updated dependencies [c7d012f]
- Updated dependencies [94f83ea]
- Updated dependencies [2ef66a2]
- Updated dependencies [6332b27]
- Updated dependencies [104c24c]
- Updated dependencies [4db8edd]
- Updated dependencies [76b3a72]
- Updated dependencies [eb775f3]
- Updated dependencies [33c9250]
- Updated dependencies [99707ce]
- Updated dependencies [53c7ecf]
- Updated dependencies [40166c6]
- Updated dependencies [78f7748]
- Updated dependencies [429d8d3]
- Updated dependencies [c4d08dc]
- Updated dependencies [210db8e]
- Updated dependencies [1e86629]
- Updated dependencies [1138cd0]
- Updated dependencies [8d4393f]
- Updated dependencies [eae1ab6]
- Updated dependencies [715a221]
- Updated dependencies [8cf3980]
- Updated dependencies [2fb28c4]
- Updated dependencies [8d21ba8]
- Updated dependencies [cbfa354]
- Updated dependencies [38ce06e]
- Updated dependencies [97715e0]
- Updated dependencies [65b4f74]
- Updated dependencies [d12d728]
- Updated dependencies [7fc071c]
- Updated dependencies [e71c820]
- Updated dependencies [e71c820]
- Updated dependencies [78b7bc7]
- Updated dependencies [2fb5067]
- Updated dependencies [cbec47a]
- Updated dependencies [365c2b0]
- Updated dependencies [3fa1856]
- Updated dependencies [9d99f84]
- Updated dependencies [acd8114]
- Updated dependencies [cb1d041]
- Updated dependencies [2d1822f]
- Updated dependencies [1f7336d]
- Updated dependencies [f64200b]
- Updated dependencies [d52f8e7]
- Updated dependencies [77da655]
- Updated dependencies [568f98b]
- Updated dependencies [55e4d4e]
- Updated dependencies [9314f28]
- Updated dependencies [3a64b08]
- Updated dependencies [e0b1fcb]
- Updated dependencies [d892ef9]
- Updated dependencies [bdd0fd3]
- Updated dependencies [1321cd4]
- Updated dependencies [a588ad5]
- Updated dependencies [a26a66b]
  - @weasel-js/geom@2.1.0
  - @weasel-js/react@2.1.0
  - @weasel-js/clock@2.1.0
  - @weasel-js/paint@2.1.0
  - @weasel-js/registry@2.1.0

## 2.0.0

### Major Changes

- 420e20a: `hostAnimator` is `createHostedAnimator`, spelled like the other factories.
  
  ```ts
  // before
  const hosted = hostAnimator({ now, requestFrame });
  // after
  const hosted = createHostedAnimator({ now, requestFrame });
  ```
  
  <!-- entry: breaking api -->
- c8c9daa: Animator's override registries are built with `createColorOverrideRegistry()` and `createTrimOverrideRegistry()`, not `new`.
  
  `ColorOverrideRegistry` and `TrimOverrideRegistry` are exported as types only.
  
  ```ts
  // before
  const colors = new ColorOverrideRegistry();
  // after
  const colors = createColorOverrideRegistry();
  ```
  
  <!-- entry: breaking api -->
- 6b9ca79: `setWeights` is `setJointWeights`: it sets one joint's weights on a skin.
  
  ```ts
  // before
  const next = setWeights(skin, count, 'arm', hits);
  // after
  const next = setJointWeights(skin, count, 'arm', hits);
  ```
  
  <!-- entry: breaking api -->
- 2a07382: The animator's `Pose` type is `SkeletonPose`, since it holds joint deltas and is not a scene node's pose.
  
  ```ts
  // before
  const track: SampledTrack<Pose> = { … };
  // after
  const track: SampledTrack<SkeletonPose> = { … };
  ```
  
  <!-- entry: breaking api -->
- 9fa0d8d: A timeline's `loop: n` runs n passes, as a clock's does, not n passes after the first.
  
  `setLoop(n)` and `loop()` count passes the same way, the one under way included. A timeline that should play three times took `loop: 2` and takes `loop: 3` now.
  
  ```ts
  // Before: three passes
  animator.timeline({ tracks, loop: 2 });
  
  // After: three passes
  animator.timeline({ tracks, loop: 3 });
  ```
  
  <!-- entry: breaking behavior -->
- 2c152a0: `skinnable` is `toSkinPolygon`: it converts a path into the polygon a skin indexes.
  
  ```ts
  // before
  const polygon = skinnable(rest);
  // after
  const polygon = toSkinPolygon(rest);
  ```
  
  <!-- entry: breaking api -->

### Minor Changes

- b550d25: `animator.cancelAll()` ends a running `cycleVertexColors`, clearing its colors, where the cycle had frozen on screen.
  
  `keepAlive` takes an optional `onCancel`, which hears the entry end through its release function or from `cancelAll`.
  
  <!-- entry: fix api -->
- b5b0782: A joint named with a dot, as Blender's `spine.001` is, no longer comes along with `axes: ['spine']`: a name reaches its own joint's axes only.
  
  `TargetAxes` takes an optional `paths`, each axis's name as its path's steps, which `skeletonAxes` and plain objects' axes now give. A name that is both one axis's and the start of another's path throws.
  
  <!-- entry: fix api -->
- df2ae04: `OnTarget` and `StaggerOnTarget`, the options every target animation and every target stagger share, are exported from `@weasel-js/animator`.
  
  <!-- entry: rank=-1 api -->
- 00ef3bb: A tween takes an `onCancel`, which runs when it stops short of its end.
  
  It runs on a cancel by handle, by `cancelKey` or by `cancelAll`, when another animation takes its key, and when a tick that threw retires it. Exactly one of `onDone` and `onCancel` runs.
  
  ```ts
  animator.tween({ from: 0, to: 1, ms: 300, onTick, onDone: finish, onCancel: abandon });
  ```
  
  <!-- entry: api -->
- 460b0ac: `@weasel-js/animator/react` exports `UseAnimatorOptions`, the type of what `useAnimator` takes, as simulation exports `UseSimulationOptions`.
  
  <!-- entry: api -->
- 74f7bf4: `brushWeights` takes an optional `from` point and sweeps the brush from there to `(x, y)`, weighing each point by its distance to that segment.
  
  <!-- entry: api -->

### Patch Changes

- 76b3ad2: A looping timeline played backward onto exactly 0 with laps behind it goes on into the lap before, rather than ending there.
  
  <!-- entry: fix -->
- 8994b94: A finished timeline set to play backward revives on a seek away from 0; one that finished at 0 stays finished, with no second `onDone`.
  
  <!-- entry: fix -->
- 3e90820: `bindClip` refuses a clip with a field of the wrong type, such as a null track or an unknown easing name, naming where it is.
  
  <!-- entry: fix -->
- cefbb9f: `bindClip` refuses a clip key with no `value`, naming it, rather than binding a track that throws when first sampled between keys.
  
  <!-- entry: fix -->
- a124808: A booked timeline books an event track at every place it sits, as it fires it, when a track or nested timeline is used twice.
  
  <!-- entry: fix -->
- dec059b: `animator.cancelAll()` called from an `onDone` reports no `cancel` event for the animation that just ended, as `handle.cancel()` reports none.
  
  <!-- entry: fix -->
- acb98a5: Canceling an animation whose target's setter throws still takes it off the animator before the error is thrown. `cancelAll` cancels every other animation first.
  
  <!-- entry: fix -->
- f2eb510: `animator.colorOverrides.set` repaints nothing when a channel is given the colors, or the function, it already holds.
  
  <!-- entry: fix -->
- c8a41db: `animator.colorOverrides.set` keeps a copy of an array it is given, so setting the same array again after editing it in place repaints.
  
  <!-- entry: fix -->
- 5aaee6b: Asking `colorOverrides.target` for a new length tells subscribers when it drops colors an earlier animation left painted.
  
  <!-- entry: fix -->
- de547d5: A loop or stagger whose factory throws is canceled, with what it started, rather than staying active and keeping the frame loop running.
  
  <!-- entry: fix -->
- 139e26a: `decay` throws a `RangeError` for a friction out of range, as `tween` and the clock do for their bad numbers.
  
  <!-- entry: fix -->
- 0bcb260: `createElementTarget` throws when given `get` without `set`, or `set` without `get`, where an animation on it had come to rest back where it started.
  
  <!-- entry: fix -->
- 670ec07: A booked timeline of infinite `duration` books each event within its `lookahead`, at a real clock time, and retimes it when the rate changes.
  
  <!-- entry: fix -->
- 99c457e: An animation whose hold or interpolator throws is retired with an `error` event, and the rest keep running. This covers a hold's `value` and `weight`, and a target tween's `easing`, `interpolate` and `interpolator`.
  
  <!-- entry: fix -->
- 3b7ffd3: A compositor tween or spring checks its input before it interrupts its `cancelKey`, as one on the main thread does. That is its `to`, `from`, `velocity` and spring constants.
  
  <!-- entry: fix -->
- 3b7ffd3: A compositor spring that falls back to the main thread runs under the id its `interrupt` event named. It also keeps the velocity it took over.
  
  <!-- entry: fix -->
- 7a9a5c7: A target tween with `ms: Infinity` and `compositor: 'auto'` runs on the main thread rather than throwing. `compositor: 'require'` refuses it.
  
  <!-- entry: fix -->
- 357c9f1: A hold on every axis shows on a target-table row added after another hold in its layer named only some axes.
  
  <!-- entry: fix -->
- e765b9c: `animator.holdRows` holds none of its rows when one of them throws. A row not in the table refuses the call before it interrupts its `cancelKey`.
  
  <!-- entry: fix -->
- 12ded8a: `jointShares` counts only weights above 0, as the skin applies them, so a negative or `NaN` weight no longer skews the weight brush.
  
  <!-- entry: fix -->
- e225656: `animator.loop` and `animator.tweenLoop` throw a `RangeError` for a `count` that is not a whole number or `Infinity`, such as `NaN` or `2.5`.
  
  <!-- entry: fix -->
- 50e06ce: A nested timeline whose `duration` is below 0 samples its tracks and books its events as one of 0, as it already fired them.
  
  <!-- entry: fix -->
- e0afaa7: Joint, field and interpolation names like `constructor` or `__proto__` read and write as their own entries, not `Object.prototype` members.
  
  A pose, skin or IK limit table without a joint named `constructor` treats it as absent in `mirrorPose`, `resolveSkeleton`, `solveIk`, `skeletonAxes` and `setJointWeights`; a pose with a `__proto__` joint keeps it as an own key; a clip naming interpolation `toString` reports it missing; and an element style key `__proto__` is skipped.
  
  <!-- entry: fix -->
- 4b16186: A target spring that interrupts a target tween with an interpolator takes over its velocity, as from a plain tween.
  
  <!-- entry: fix -->
- 5aa7bc1: Canceling an animation from another's `onTick` asks for no extra frame. A paint that `onTick` requests is no longer followed by a frame that paints nothing.
  
  <!-- entry: fix -->
- e3b0356: `staggerVertexColors` with `anchorMs: 0` steps each anchor to its color in turn, and refuses a negative or non-finite time or origin.
  
  <!-- entry: fix -->
- 9bd892d: `Target.commit` on a target nothing is moving shows the value at once, so an element target's style follows a commit.
  
  <!-- entry: fix -->
- feec844: A target table throws on `remove`, `set` or `target` of a row that is not in use, and `add` with a value of the wrong length takes no row.
  
  <!-- entry: fix -->
- f834acb: A frame ticks animations in the order they registered, also after a delayed one starts or one turns backward.
  
  <!-- entry: fix -->
- 19d6faa: A timeline canceled by an event at a lap's seam, or by a track's `onTick`, holds no target afterward and fires nothing more that frame.
  
  <!-- entry: fix -->
- 2d723fd: `toClip` throws, naming where, on a time, `duration`, `at`, weight or bezier point that is not finite, which JSON would write as `null`.
  
  <!-- entry: fix -->
- dce9e3e: `animator.trimOverrides.set` repaints nothing when a node is given the trim override it already holds.
  
  <!-- entry: fix -->
- ca79b0e: `animator.trimOverrides.set` with neither `start` nor `end` drops the node's override, so `has` no longer reports a trim that paints nothing.
  
  <!-- entry: fix -->
- f2ba5e1: `target.axisIndexes`, and a hold's `axes`, refuse a name that is both an axis and the start of others' names, with or without `paths`.
  
  <!-- entry: fix -->
- 4f264d0: Values held between two bounds go through geom's `clamp` and `clamp01` rather than local copies.
  
  A loupe whose `minFactor` is above its `maxFactor` now settles on the low bound, as `clamp` does, where it settled on the high one.
  
  <!-- entry: rank=-5 behavior -->
- a83c9bd: A `cycleVertexColors` cycle with `direction: -1` eases each cycle as a forward one does, only turning the other way.
  
  <!-- entry: fix visual -->
- 14a0949: A `cycleVertexColors` cycle ends, and lets the animator's frame loop stop, once `colorOverrides.set`, `clear`, or `clearAll` replaces or removes it.
  
  <!-- entry: fix perf -->
- ef687f1: `setJointWeights` gives a joint the share asked for where another joint weighs a negative number or NaN. It zeroes those weights.
  
  <!-- entry: fix -->
- 4bda721: Own-key lookups go through registry's `getOwn` and `hasOwnKey` rather than hand-written `Object.hasOwn` checks.
  
  <!-- entry: internal -->
- 1347e05: A stagger's handle reads a time scale of 1 and unpaused once it has finished or been canceled, as every other `AnimationHandle` does.
  
  <!-- entry: fix -->
- 012b439: A custom `TargetAxes.add` gets a `delta` exactly as long as the target's axes, and one of its own when it reads another target while it runs.
  
  <!-- entry: fix -->
- 780c368: `createTargetTable` refuses a `capacity` that is not a whole number, with an error naming `capacity`.
  
  <!-- entry: fix -->
- b5e97b8: A target table made from frozen options works under `animator.holdRows`. Refilling its rows no longer writes to the options object.
  
  <!-- entry: fix -->
- d497853: A booked timeline forgets event tracks an edit removed and placements a nested track moved away from.
  
  Dragging a nested timeline along the ruler no longer grows its memory, and moving one back books from the playhead on.
  
  <!-- entry: fix -->
- d4888dd: An event track added by `edit` to a booked timeline books its events from the playhead on.
  
  The same holds for a nested track moved to a new `at`; events behind the playhead are no longer booked at once.
  
  <!-- entry: fix -->
- 91bd051: An `edit` that shortens a timeline below its playhead brings the playhead to the new end.
  
  A timeline playing backward goes on back from there instead of finishing or taking a lap forward.
  
  <!-- entry: fix -->
- e2f8ef6: An `edit` to a sampled track's `target`, `weight`, or `axes` takes effect while the playhead is within its keys.
  
  A target the track no longer names keeps what it was showing.
  
  <!-- entry: fix -->
- f19cbf2: A targeted sampled track nested at two places moves its target through each placement in turn.
  
  One placement no longer undoes the other's hold every frame.
  
  <!-- entry: fix -->
- 9e1861a: A timeline played again after it finished reports its next end and cancel to `animator.watch`.
  
  When one of its tracks throws, it lets go of its targets.
  
  <!-- entry: fix -->
- 8992639: A frame rendered right after a timeline's `seek` or `edit` draws the time it seeked to, not the frame before.
  
  <!-- entry: fix -->
- eb5c5f9: A finished timeline seeked under a backward `animator.setTimeScale` plays back from where it lands.
  
  One seeked to its start stays finished instead of calling `onDone` again.
  
  <!-- entry: fix -->
- e0e02f9: A handler that seeks from the end of a lap stops that frame's events, as from any other handler.
  
  An event exactly where the seek lands fires when playback next advances.
  
  <!-- entry: fix -->
- Updated dependencies [e973dcd]
- Updated dependencies [851a4d3]
- Updated dependencies [d764d06]
- Updated dependencies [a98ad34]
- Updated dependencies [2c2ab71]
- Updated dependencies [4fb8cbf]
- Updated dependencies [9249b26]
- Updated dependencies [ec44e4c]
- Updated dependencies [4f264d0]
- Updated dependencies [84028cb]
- Updated dependencies [af88833]
- Updated dependencies [b29cf9e]
- Updated dependencies [6821bac]
- Updated dependencies [9707f7c]
- Updated dependencies [f88b38b]
- Updated dependencies [b68c9a2]
- Updated dependencies [39f4ad4]
- Updated dependencies [a66885d]
- Updated dependencies [b90239c]
- Updated dependencies [35a99f3]
- Updated dependencies [687d98f]
- Updated dependencies [105a6bf]
- Updated dependencies [c71fb10]
- Updated dependencies [cc3910a]
- Updated dependencies [4f451f8]
- Updated dependencies [29d293c]
- Updated dependencies [6cef61c]
- Updated dependencies [fcc5602]
- Updated dependencies [c3da788]
- Updated dependencies [ece64a6]
- Updated dependencies [fcc5602]
- Updated dependencies [bfc26b4]
- Updated dependencies [0046729]
- Updated dependencies [fcc5602]
- Updated dependencies [ece64a6]
- Updated dependencies [ece64a6]
- Updated dependencies [b6863aa]
- Updated dependencies [36dac61]
- Updated dependencies [27eb7f9]
- Updated dependencies [754e0c6]
- Updated dependencies [aedb49f]
- Updated dependencies [daba59f]
- Updated dependencies [7a053e0]
- Updated dependencies [acb38fe]
- Updated dependencies [644baad]
- Updated dependencies [cbd9a26]
- Updated dependencies [8c2d558]
- Updated dependencies [af85c85]
- Updated dependencies [6a9cd12]
- Updated dependencies [af85c85]
- Updated dependencies [5d79d0e]
- Updated dependencies [43e65cf]
- Updated dependencies [e280844]
- Updated dependencies [f889447]
- Updated dependencies [b9a8c62]
- Updated dependencies [a3caa9d]
- Updated dependencies [1dc92ce]
- Updated dependencies [ced5841]
- Updated dependencies [4949266]
- Updated dependencies [9f6da2d]
- Updated dependencies [15a78d8]
- Updated dependencies [f54c013]
- Updated dependencies [2acda2a]
- Updated dependencies [1cc8fea]
- Updated dependencies [3588b89]
- Updated dependencies [9a45d4a]
- Updated dependencies [4f2ce5c]
- Updated dependencies [4e54b4e]
- Updated dependencies [2b26641]
- Updated dependencies [eec8a23]
- Updated dependencies [353033f]
- Updated dependencies [27f0928]
- Updated dependencies [a3f0833]
- Updated dependencies [0157b15]
- Updated dependencies [4f35254]
- Updated dependencies [0118cd0]
- Updated dependencies [70213a5]
- Updated dependencies [4f9848f]
- Updated dependencies [4c0bb1b]
- Updated dependencies [4dff167]
- Updated dependencies [514f6ad]
- Updated dependencies [d455bd2]
- Updated dependencies [11c9e5f]
- Updated dependencies [241446a]
- Updated dependencies [81cc3f8]
- Updated dependencies [e0a11e4]
- Updated dependencies [e280844]
- Updated dependencies [a7fd87a]
- Updated dependencies [0f0c7e5]
- Updated dependencies [ce89e1f]
- Updated dependencies [c4d419b]
- Updated dependencies [da7dd2e]
- Updated dependencies [8cbcaf4]
- Updated dependencies [2d649c0]
- Updated dependencies [5b84935]
- Updated dependencies [02900a7]
- Updated dependencies [308226e]
- Updated dependencies [b2ecf6d]
- Updated dependencies [8af195e]
- Updated dependencies [7459739]
- Updated dependencies [5d43ec9]
- Updated dependencies [57af464]
- Updated dependencies [2338cee]
- Updated dependencies [8882b53]
- Updated dependencies [174d6ef]
- Updated dependencies [a20fc8c]
- Updated dependencies [a2fbf00]
- Updated dependencies [e6871f1]
- Updated dependencies [1ad4f25]
- Updated dependencies [1eb7552]
- Updated dependencies [7863d23]
- Updated dependencies [de8f61d]
- Updated dependencies [ec23b4e]
- Updated dependencies [de8f61d]
- Updated dependencies [28b5165]
- Updated dependencies [ff70ebe]
- Updated dependencies [0f43324]
- Updated dependencies [f4b9a4a]
- Updated dependencies [85f85ba]
- Updated dependencies [adb1290]
- Updated dependencies [b98bad7]
- Updated dependencies [0d377ec]
- Updated dependencies [435c248]
- Updated dependencies [e1e7241]
- Updated dependencies [977164c]
- Updated dependencies [9aed377]
- Updated dependencies [c491f93]
- Updated dependencies [aadb086]
- Updated dependencies [09f0c86]
- Updated dependencies [d11dc30]
- Updated dependencies [5ad7bc0]
- Updated dependencies [481218b]
- Updated dependencies [f8172cf]
- Updated dependencies [e5395a6]
- Updated dependencies [cd7ffdb]
- Updated dependencies [8ced7e2]
- Updated dependencies [5ed6215]
- Updated dependencies [9cacd4b]
- Updated dependencies [f95e342]
- Updated dependencies [d6ba47e]
- Updated dependencies [fcc5602]
- Updated dependencies [fcc5602]
- Updated dependencies [880cbbf]
- Updated dependencies [2932eb2]
- Updated dependencies [c1a3072]
- Updated dependencies [968362b]
- Updated dependencies [f4bfab5]
- Updated dependencies [e6c888e]
- Updated dependencies [fcc5602]
- Updated dependencies [3cf6a17]
- Updated dependencies [56089ae]
- Updated dependencies [f544aeb]
- Updated dependencies [4f2d1e0]
- Updated dependencies [ece64a6]
- Updated dependencies [9c507b5]
- Updated dependencies [9c507b5]
- Updated dependencies [ff4504e]
- Updated dependencies [58f9d2e]
- Updated dependencies [c67bcfa]
- Updated dependencies [f04bbbc]
- Updated dependencies [0f60e3d]
- Updated dependencies [5124d5a]
- Updated dependencies [0f60e3d]
- Updated dependencies [3207a40]
- Updated dependencies [e49aa18]
- Updated dependencies [70076bc]
- Updated dependencies [6a9a3dc]
- Updated dependencies [3f553ff]
- Updated dependencies [5d75785]
- Updated dependencies [4d31cf0]
- Updated dependencies [af132bc]
- Updated dependencies [2d57c94]
- Updated dependencies [f004638]
- Updated dependencies [3c27e36]
- Updated dependencies [3c27e36]
- Updated dependencies [ce5d609]
- Updated dependencies [dd5a540]
- Updated dependencies [4a4d7c9]
- Updated dependencies [73f549e]
- Updated dependencies [73f549e]
- Updated dependencies [a13982c]
- Updated dependencies [52ee422]
- Updated dependencies [73f549e]
- Updated dependencies [4bcea5f]
- Updated dependencies [6fcc7aa]
- Updated dependencies [eb8fe62]
- Updated dependencies [e9613f8]
- Updated dependencies [f004638]
- Updated dependencies [52d9d64]
- Updated dependencies [e3c67e9]
- Updated dependencies [34090f0]
- Updated dependencies [03b9392]
- Updated dependencies [15e923d]
- Updated dependencies [5962dc2]
- Updated dependencies [5dae54d]
- Updated dependencies [0208a3b]
- Updated dependencies [bb7bb11]
- Updated dependencies [ee1de44]
- Updated dependencies [56fda8d]
- Updated dependencies [f88d616]
- Updated dependencies [1c2c1ac]
- Updated dependencies [1d8e163]
- Updated dependencies [e08d172]
- Updated dependencies [429e80c]
- Updated dependencies [002ff57]
- Updated dependencies [7a7ea82]
- Updated dependencies [9521334]
- Updated dependencies [12cfcfc]
- Updated dependencies [415e5b8]
- Updated dependencies [e68cb62]
- Updated dependencies [0ee2887]
- Updated dependencies [767af8a]
- Updated dependencies [fb702eb]
- Updated dependencies [c11f37e]
- Updated dependencies [e39dbc5]
- Updated dependencies [98d2f9a]
- Updated dependencies [cf2ad81]
- Updated dependencies [60c082d]
- Updated dependencies [1e58c0d]
- Updated dependencies [d3b462a]
- Updated dependencies [49f1f5b]
- Updated dependencies [1f05956]
- Updated dependencies [a8efdf5]
- Updated dependencies [774e9cc]
- Updated dependencies [e841e68]
- Updated dependencies [18f7289]
- Updated dependencies [a5caeed]
- Updated dependencies [34b8a3f]
- Updated dependencies [e3148d0]
- Updated dependencies [0d977b8]
- Updated dependencies [5dd240d]
- Updated dependencies [8b01b26]
- Updated dependencies [2c0f2fe]
- Updated dependencies [12816b7]
- Updated dependencies [6803209]
- Updated dependencies [f857c86]
- Updated dependencies [aec0cec]
- Updated dependencies [5202a9f]
- Updated dependencies [174070d]
  - @weasel-js/geom@2.0.0
  - @weasel-js/registry@2.0.0
  - @weasel-js/clock@2.0.0
  - @weasel-js/paint@2.0.0
  - @weasel-js/react@2.0.0

## 1.19.1

### Patch Changes

- e17dbd6: An animation is painted the frame the animator advances it, not the frame after.
  
  <!-- entry: fix -->
- Updated dependencies [71c3f85]
- Updated dependencies [1691dec]
- Updated dependencies [b62d643]
- Updated dependencies [87bf0a8]
- Updated dependencies [8725f6c]
- Updated dependencies [d5593b2]
- Updated dependencies [1da0762]
- Updated dependencies [9f44d6d]
- Updated dependencies [d11f1df]
- Updated dependencies [8562ebe]
- Updated dependencies [2c3416d]
  - @weasel-js/geom@1.19.1
  - @weasel-js/paint@1.19.1
  - @weasel-js/react@1.19.1
  - @weasel-js/registry@1.19.1
  - @weasel-js/clock@1.19.1

## 1.19.0

### Patch Changes

- 8d3f30f: `axesOf` keeps a plain object's own `__proto__` field, as `JSON.parse` makes one, when it builds a value back from its axes.
  
  <!-- entry: rank=-5 fix -->
- 24fe08a: Frames far apart on the clock no longer throw: the animator's clock stops at `Number.MAX_VALUE`, as an endless clock does. A frame gap past the double range counts as the largest double.
  
  <!-- entry: fix -->
- ebc9f52: A tween shorter than 1 ms, on its own or on a target, moves at its own length rather than as a 1 ms tween.
  
  <!-- entry: fix -->
- 63ce1c6: A timeline frame played backward fires no events, including one at the time a seek landed on.
  
  <!-- entry: fix -->
- ec703b3: A timeline canceled by one of its own event handlers fires no more events, in that frame or after.
  
  <!-- entry: fix -->
- eb8743c: A seek on a timeline with an infinite `duration` lands at the time asked.
  
  <!-- entry: fix -->
- 871e410: An endless timeline on a clock near `Number.MAX_VALUE` keeps its playhead inside its lap, and a seek to `Number.MAX_VALUE` lands there too.
  
  <!-- entry: fix -->
- 5be32af: A timeline, root or nested, throws a `RangeError` on a `NaN` `duration`, as a tween does on a `NaN` `ms`.
  
  <!-- entry: fix -->
- 857c097: A timeline with a negative `duration` plays as one of no length, its playhead at 0.
  
  <!-- entry: fix -->
- b1309b2: An animator tween with its own `interpolate` or `interpolator` ends exactly at `to`. It is handed exactly 1 on its last frame, whatever its easing answers there.
  
  <!-- entry: fix -->
- ee0609a: Releasing a weight-0 hold with a commit, under holds that cover the target outright, leaves the committed value where it was.
  
  <!-- entry: rank=-5 fix -->
- cd31516: A d3 transition ends every node exactly at its target pose, and a numeric `tween` exactly at its `to`.
  
  <!-- entry: fix -->
- b1309b2: A typed array's `NaN`, `Infinity`, `-Infinity` and `-0` survive a JSON round trip through `tagTypedArrays`, which writes them by name. Files saved before still read as they did. An animation clip still refuses a typed array holding a non-finite number.
  
  <!-- entry: fix data -->
- 352b221: The weight brush paints each point's share of the active joint, so painting a joint raises it even on a skin whose weights do not sum to 1.
  
  `jointShares(skin, joint, count)` is the share the brush and the weight overlay both read.
  
  <!-- entry: fix api -->
- Updated dependencies [aaeec8d]
- Updated dependencies [65ee9a0]
- Updated dependencies [8c4c266]
- Updated dependencies [6ae419d]
- Updated dependencies [b1309b2]
- Updated dependencies [153719c]
- Updated dependencies [bce00fd]
- Updated dependencies [98a8020]
- Updated dependencies [6d7aae1]
- Updated dependencies [326d7be]
- Updated dependencies [2740ed4]
- Updated dependencies [f8a6830]
- Updated dependencies [9ec70fe]
- Updated dependencies [d09a6c1]
- Updated dependencies [42e088a]
- Updated dependencies [214a57e]
- Updated dependencies [8a41dc2]
- Updated dependencies [433a5ad]
- Updated dependencies [b1309b2]
- Updated dependencies [01e5634]
- Updated dependencies [4ecaf12]
- Updated dependencies [3ed07dc]
- Updated dependencies [25b09cf]
- Updated dependencies [867f10c]
- Updated dependencies [d5a83f9]
- Updated dependencies [799636f]
- Updated dependencies [c09afdf]
- Updated dependencies [e36ca03]
- Updated dependencies [d83feb6]
- Updated dependencies [337b676]
- Updated dependencies [c2465cd]
- Updated dependencies [458e1c2]
- Updated dependencies [dd13518]
- Updated dependencies [b62813d]
- Updated dependencies [f68d93b]
- Updated dependencies [6321d2a]
- Updated dependencies [b1309b2]
- Updated dependencies [7a7c2ef]
- Updated dependencies [f718790]
- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [2bf3397]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
- Updated dependencies [f0c159d]
- Updated dependencies [886642a]
- Updated dependencies [b1309b2]
- Updated dependencies [2f5f287]
- Updated dependencies [eaff448]
- Updated dependencies [b1309b2]
  - @weasel-js/geom@1.19.0
  - @weasel-js/clock@1.19.0
  - @weasel-js/paint@1.19.0
  - @weasel-js/registry@1.19.0
  - @weasel-js/react@1.19.0

## 1.18.2

### Patch Changes

- 99b8ada: Fixes to slews, color cycles, bus gains and the node raster host found by an audit of the motion and media packages.
  
  - `slewToward` and `createSlew` stay finite over a step of zero time. A direction with no rate jumps to the target whatever the step, and a limited one holds over a zero, negative or NaN step. Before, an unlimited direction over `dt` 0 answered NaN, and a slew kept that NaN from then on.
  - `cycleVertexColors` throws a `RangeError` for a `msPerCycle` that is not positive, before it installs anything. Before, 0 or NaN painted NaN colors, and a negative time turned the colors backward, which `direction: -1` does.
  - A bus's `setGain` throws a `RangeError` for a value or ramp that is not finite, and keeps the gain it had. Before, it kept a NaN gain, and every later mute or solo on any bus rewrote it and threw from a real `AudioParam`.
  - A voice's `setGain` refuses the same, by the same check, and keeps the level it had. Before, a NaN gain made every later `setPosition` on the voice throw.
  - A node raster host's `render` returns pixels whose `data.buffer` holds only them. Before, a small image was a view into Node's shared `Buffer` pool.
  - A node raster host disposed while its page is still opening rejects the render in flight as on a disposed host, rather than with the closed page's error.
- db5276d: Fixes to audio voices and patterns, clock syncing, timeline seeks, tween durations and the node raster host.
  
  - A voice's `gain`, `rate`, `detune`, `pan` and `position`, given to `play`, `playNote`, `playNoise` or `stream` or set on its handle, and the position `setListener` takes, throw a `RangeError` when not finite. Before, a real AudioParam threw after the voice had kept the value, and a worklet voice mixed NaN into its whole bus. This newly throws where a non-finite value used to be accepted.
  - `setListener` throws a `RangeError` on an option that is not finite (`refDistance`, `maxDistance`, `rolloffFactor`, `panWidth`, `right`). Before, it gave every positioned voice a NaN gain or pan.
  - A pattern player's `start` throws on a time that is not finite before it counts itself playing. Before, it threw from the booking and was left reporting `playing()` true with nothing booked, so a later `start` did nothing.
  - A full voice pool whose every voice scores NaN steals one, where it found no victim and threw.
  - A clock's `sync` throws a `RangeError` on a time that is not finite. Before, one such sync left `elapsed` NaN for good.
  - A timeline `seek` before 0 lands on 0, and one past `duration` with no laps left lands on `duration`. Before, `seek(-20)` reported `time()` as -20 and held the playhead at 0 for 20 ms before playing.
  - `animator.tween` throws a `RangeError` on an `ms` that is NaN, for a plain tween and a target tween alike. Before, the tween started and its first frame threw out of the animator's frame, stopping every other animation on every frame after.
  - `animator.stagger` throws a `RangeError` on a delay that is not finite, a numeric `Infinity` included, before any item starts. Before, that item never fired and the stagger never finished. A delay function is now asked for every index before the first item starts.
  - A node raster host whose page or browser has closed opens a new one for its next render, where it failed every render after.
- 7924629: Fixes to timeline seeks, the animator's frames, IK input, the audio scheduler and pattern player, and the node raster host.
  
  - A timeline seek past `duration` with laps left lands in the later lap at once: `time()` reads the time in that lap and its sampled tracks show it before the next frame. Before, `time()` read the raw time until the next frame, and a finished timeline that `setLoop` had given laps stayed past its end for good. A seek to the end samples at once too.
  - `hostAnimator`'s `tick` and `follow` throw `RangeError` on a time or rate that is not finite. Before, one such frame left every animation's time NaN and the animator stuck mid-frame.
  - `solveIk` throws `RangeError` on a `target`, `tip` or `pole` that is not finite, where it returned a pose with every chain joint's rotation NaN.
  - A decay on a target with `friction: 1` throws saying a coast on a target needs friction below 1, where it threw about damping the caller never gave. `DecayOptions.friction` documents its range as (0, 1].
  - A scheduled callback that stops and starts the audio scheduler no longer leaves two pass timers running, each firing every pass, one of them past the next `stop`.
  - A pattern player stopped and started again from its own `onStep` plays once from the new start. Before, the step it was on also booked its next step, so two step chains ran over one count.
  - `VoiceHandle.stop(fadeMs)` throws `RangeError` on a fade that is not finite, before touching the voice. Before, an infinite fade threw from the AudioParam and left the voice playing but marked as fading.
  - Every audio param write refuses a value or ramp that is not finite before canceling what is scheduled, so a refused write keeps the ramp in flight. A reverb or delay's `setMix` and `setFeedback` keep their old value when the write is refused.
  - A node raster host whose page crashed opens a new page for the next render. A crashed page stays open, so every render after it failed.
- Updated dependencies [db5276d]
- Updated dependencies [0e5661d]
- Updated dependencies [30dd2dc]
- Updated dependencies [b188aea]
- Updated dependencies [07205dd]
  - @weasel-js/clock@1.18.2
  - @weasel-js/react@1.18.2
  - @weasel-js/paint@1.18.2
  - @weasel-js/registry@1.18.2
  - @weasel-js/geom@1.18.2

## 1.18.1

### Patch Changes

- @weasel-js/clock@1.18.1
  - @weasel-js/geom@1.18.1
  - @weasel-js/paint@1.18.1
  - @weasel-js/react@1.18.1
  - @weasel-js/registry@1.18.1

## 1.18.0

### Patch Changes

- a78c393: - A nested timeline's `duration` now ends it: its events past that time no longer fire or book, and its sampled tracks hold where they stand at it, as a root timeline does at its own.
  - A timeline seeked from inside an event's handler goes on from where the seek landed: the rest of the span the frame crossed no longer fires, the events after the seek fire on the replay, and a seek from the last edge no longer calls `onDone` early or skips it at the end of the replayed pass.
  - `TimelineHandle.seek` throws a `RangeError` on NaN or an infinite time, which used to leave the timeline stuck.
  - `easeInSine` and `easeInBack` now return exactly 1 at t=1, and `easeOutBack` exactly 0 at t=0, so a tween with a discrete `interpolate` lands on `to`.
- 229d0e7: `setWeights` weighs a joint named like an `Object.prototype` member (`constructor`, `toString`) as its own joint, where it used to drop it and write the weights onto the prototype's function; `dropSkinJoints` hands back the same skin for such a name when the skin does not weigh it.
  Canceling a `cycleVertexColors` cycle leaves alone an override set on the same node and channel since, and a second cancel does nothing.
  A release of a pointer the recognizer never saw pressed no longer ends the multitouch gesture the held fingers are making.
  `keySpecFromKey` and `keySpecFromCode` print a key named like an `Object.prototype` member as itself rather than throwing or answering a function, and `key('constructor+K')` throws as for any unknown modifier.
  kernel3d's pick and snap indexes share one box-validity test and one padding.
- Updated dependencies [fe6a382]
- Updated dependencies [b7ef242]
- Updated dependencies [206b78d]
- Updated dependencies [b4163e6]
- Updated dependencies [a78c393]
- Updated dependencies [cfe8a8a]
- Updated dependencies [6cd51e2]
- Updated dependencies [b93c1dd]
- Updated dependencies [d83476e]
- Updated dependencies [89b2c65]
- Updated dependencies [1e0adbb]
- Updated dependencies [2455bb4]
- Updated dependencies [e3ce292]
  - @weasel-js/paint@1.18.0
  - @weasel-js/geom@1.18.0
  - @weasel-js/react@1.18.0
  - @weasel-js/clock@1.18.0
  - @weasel-js/registry@1.18.0

## 1.17.3

### Patch Changes

- f9e1b14: `@weasel-js/core` and `@weasel-js/animator` take `@msb235/blits` as a peer dependency at `^1.1.0` instead of a dependency pinned at exactly `1.1.0`. An app on any blits 1.x from 1.1.0 up now shares its own copy with weasel instead of getting a second one nested inside it. npm installs the peer automatically; an app that installs blits itself keeps the version it chose.
- Updated dependencies [13c6f66]
  - @weasel-js/geom@1.17.3
  - @weasel-js/clock@1.17.3
  - @weasel-js/paint@1.17.3
  - @weasel-js/react@1.17.3
  - @weasel-js/registry@1.17.3

## 1.17.2

### Patch Changes

- 3dfa153: Pin `@msb235/blits` at exactly `1.1.0` again, in place of 1.17.1's `^1.0.0`. An app taking blits as a `^1` range still shares this one copy with weasel.
- Updated dependencies [32e0dd5]
- Updated dependencies [3dfa153]
- Updated dependencies [4eaadcc]
- Updated dependencies [dd926dc]
- Updated dependencies [019b877]
- Updated dependencies [47679f8]
- Updated dependencies [33c0cbd]
- Updated dependencies [90024bc]
- Updated dependencies [df46c46]
- Updated dependencies [ffacbd8]
  - @weasel-js/paint@1.17.2
  - @weasel-js/clock@1.17.2
  - @weasel-js/geom@1.17.2
  - @weasel-js/react@1.17.2
  - @weasel-js/registry@1.17.2

## 1.17.1

### Patch Changes

- f45b9b5: Take `@msb235/blits` as `^1.0.0` instead of pinning `0.20.0` exactly, so an app on blits 1.x shares one copy with weasel rather than installing a second beside it. blits 1.0.0's one breaking change reserves the shader-patch name `lag`, which weasel does not use.
- Updated dependencies [f45b9b5]
  - @weasel-js/clock@1.17.1
  - @weasel-js/geom@1.17.1
  - @weasel-js/paint@1.17.1
  - @weasel-js/react@1.17.1
  - @weasel-js/registry@1.17.1

## 1.17.0

### Patch Changes

- 38e8c77: `useAnimator` whose `clock` was taken away measured its next frame from the clock's last time, on another timeline: running animations then jumped, most often straight to their ends. It now starts again from where the clock left it, as it already did on a new clock.
- 986134b: A spring handed to the compositor on a target with angle axes turned the long way round to its destination, where the same spring on the main thread takes the short way.
- a7f57b8: A run handed to the compositor and taken back while it played backward committed where it stood, rather than keeping its destination committed as a run on the main thread does. A `target.commit(target.committed())` then jumped the element to the destination, and a tween started on it then landed in the wrong place.
- b0c009e: A run handed to the compositor ended at its destination whenever the browser animation finished, even where the animator's own clock was short of the end, as after time hidden, which the browser counts and the animator does not. It now ends by its own clock and places the browser animation back where that clock stands. Reversed between the browser finishing it and the frame that follows, it no longer jumps to its start.
- f7dc7c8: A run handed to the compositor came back from a hidden page wrong. Its clock dropped all the time since it was last read rather than only the time hidden, then stood still until the browser animation finished, so `read()` and `live()` reported a frozen value while the element moved; the browser animation was not placed back on the animator's clock; and a read while the page was hidden counted the hidden time. `useVisibleRaf` takes an `onSuspend` beside `onResume`, and `hostAnimator`'s handle a `suspended()`, which the animator uses to stop counting.
- 46a7b46: A tween on a target given `interpolate` or `interpolator`, played backward to its start while a hold or another animation still moved the target, left the target off its start by the last frame's step, for good where nothing else asked for a frame.
- b5cd64f: A spring or physics animation handing values to `onTick` with a mass of 0 or below, a negative damping or stiffness, or a constant that is NaN, ran on for good, ticking NaN or a value running away. It now throws, as the same constants on a target do. A decay with `friction` outside (0, 1] throws saying so, where 0 threw an error from deep inside the engine and above 1 sped up for good.
- ceb8c55: A tween or spring on a target whose setter threw as it started left the target counted as moving for good: `target.active` stayed true, and another animator was refused it. The target is now let go before the error reaches the caller.
- efcc47a: A target whose `show` threw stopped the animator's frame loop, freezing every animation it ran, on every target. The error is now logged and what moves that target is stopped, as a tick that throws retires its animation, and the rest play on.
- d28ff77: Depends on `@msb235/blits` 0.20.0, up from 0.18.0. Neither release breaks anything the kit calls. Among their fixes: a seek back over children that a forward seek passed plays them in order again on the next frame, `inert` no longer reads true after a seek back while a staggered subject still has motion to come, so a frame loop sleeping on it wakes, and a child whose rate is written every frame keeps a bounded history instead of one entry per write.
- 34203da: Hand animator runs on DOM elements to the browser's compositor, when the caller asks. `createElementTarget({ element, style, value })` makes a target shown as an element's inline style; a `tween`, `spring`, `decay`, or `physics` given `compositor: 'auto'` that runs alone on one, has no `onTick`, and whose style is only `transform`, `translate`, `rotate`, `scale`, and `opacity` is sampled into keyframes and handed to `Element.animate`, so it costs the main thread nothing per frame. The animator's clock stays in charge: pause, resume, time scale, reversal, an outside clock's seeks, and time spent hidden all re-place the browser animation, and a cancel commits where it stands. Another animation or hold on the target takes the run back to the main thread, where the two add. A new `compositor: 'off' | 'auto' | 'require'` option on every target animation chooses; it defaults to `'off'`, since past a few thousand elements the compositor can be the slower path, by a margin that depends on the machine and the main thread's load. `'require'` throws saying why a run cannot be handed off, and `animator.live()` marks handed-off rows `compositor: true`. Additive: nothing changes for existing targets.
- df080bc: `<SceneViewCanvas worker>` paints its scene from a worker. The component hands its canvas to the worker with `transferControlToOffscreen`, and on each frame sends it only what changed: the changed nodes in their saved form, the pose overrides, and the view, size, and layer settings. The worker keeps its own copy of the scene and draws it with its own renderer. Hit-testing, input, and overlays stay on the page. The worker's module imports `serveSceneRender` from the new `@weasel-js/core/render-worker` entry and registers whatever paints a node there: node shapes, fonts, paint kinds, shader programs (GLSL, WGSL, or both), and the scene registry. `alphaFor` still applies: the page calls it and sends the alphas that changed, and scroll offsets cross too. `workerRef` gives `snapshot()` in place of `toBlob`, which a transferred canvas no longer allows. A host that is not React drives `startSceneRenderWorker` from its own frame loop.
  
  The worker runs no loop of its own: it paints when the page's frame loop sends a frame, so it paints nothing while the canvas is off screen or the tab is hidden. A worker decodes raster images itself, and asks the page for an SVG source, which needs an `<img>` to rasterize.
  
  The renderer's `canvas` option takes an `OffscreenCanvas`. The image cache's own loader decodes rasters with `fetch` and `createImageBitmap` where there is no `<img>`, and `setImageLoader` replaces it. A worker's `self.fonts` loads invalidate glyphs the way `document.fonts` loads do.
  
  A worker view runs its own animator. The worker module registers animation programs by key (`serveSceneRender({ animations })`), and the page plays them through `workerRef.current.animator.play(key, params)` and steers them by id or key; their vertex-color and trim overrides paint as an `animator` does on the page. The animator moves on the page's frames, so it stops while the canvas is unseen, and given `clock` it follows a page clock: its pause holds the animations, and a seek back plays them backward. `hostAnimator` in `@weasel-js/animator` is that animator for any host that runs its own frames.
  
  An image node can draw a `bitmapSrc` bitmap in a worker view: the worker asks the page for it and is sent a copy. `bitmapSrc` names now carry a token of the realm that minted them, and `adoptBitmapSrc` puts a bitmap minted in another realm into the image cache under its name.
  
  `<SceneCanvas worker>` paints the scene layers from a render worker and the rest of the layer stack on the page: the layers below the scene and above it (grid, ghosts, selection and path-edit chrome, consumer layers) each paint into a page canvas of their own, stacked with the worker's, and the top one takes input. A page layer placed between two scene layers gives each part of the scene its own worker. The handle's `readIds` and `pickAt` read every canvas of the stack, the worker's a round trip away and in the page's `scenePickIds` numbering, and `readIdsSync` answers `null` there, so `geometry.picking: 'pixels'` walks the shapes. A prop worker mode cannot honor is a type error: `animator`, `paintInto`, `inputElement`, `backend`, and a scene slot's functions; the worker's canvas and the page's beside it paint with WebGL 2. The handle's `worker` gives the worker's animator and a snapshot of the whole stack.
  
  This changes `SceneCanvasProps` and `SceneViewCanvasProps` into unions of a page-painted and a worker-painted branch, which breaks a wrapper that writes `Omit<SceneCanvasProps<…>, K>`: an `Omit` of a union merges its branches, and the merged props are assignable to neither. Distribute it instead, `SceneCanvasProps<…> extends infer P ? (P extends unknown ? Omit<P, K> : never) : never`, as `LeanSceneCanvasProps` and labkit's `TrialSceneCanvasProps` now do. `SceneViewCanvas` also takes `dpr`.
- Updated dependencies [f7dc7c8]
- Updated dependencies [d28ff77]
- Updated dependencies [9e2e425]
- Updated dependencies [5067c7a]
- Updated dependencies [561550a]
- Updated dependencies [6539d70]
- Updated dependencies [b497b07]
- Updated dependencies [75ef6d9]
- Updated dependencies [12e9c39]
- Updated dependencies [9d25103]
- Updated dependencies [3b08834]
- Updated dependencies [ceff0c3]
- Updated dependencies [52fd33e]
- Updated dependencies [454e8e1]
  - @weasel-js/react@1.17.0
  - @weasel-js/clock@1.17.0
  - @weasel-js/geom@1.17.0
  - @weasel-js/paint@1.17.0
  - @weasel-js/registry@1.17.0

## 1.16.2

### Patch Changes

- 65d2e7c: Depends on `@msb235/blits` 0.18.0, up from 0.16.1. Neither release breaks anything the kit calls. Among their fixes: a seek back now finds a voice that an earlier forward seek played to its end, so scrubbing back over a finished effect shows it again; and a voice's `seek` throws a `RangeError` for a time that is not a finite number, where a `NaN` time used to leave the voice showing nothing.
- Updated dependencies [944faa2]
- Updated dependencies [847875c]
  - @weasel-js/geom@1.16.2
  - @weasel-js/clock@1.16.2
  - @weasel-js/paint@1.16.2
  - @weasel-js/react@1.16.2
  - @weasel-js/registry@1.16.2

## 1.16.1

### Patch Changes

- Updated dependencies [3afef45]
- Updated dependencies [5a2e82a]
- Updated dependencies [25a1ff7]
  - @weasel-js/geom@1.16.1
  - @weasel-js/registry@1.16.1
  - @weasel-js/clock@1.16.1
  - @weasel-js/react@1.16.1
  - @weasel-js/paint@1.16.1

## 1.16.0

### Patch Changes

- 63056ee: A stroke can now draw only part of its path. `Stroke.trim` is a `StrokeTrim`, `{ start?, end?, pace? }`, and the stroke draws the stretch between `start` and `end` in the order the path was authored. Each edge is a `TrimAt`: a bare number is a fraction of the whole path, `{ length }` an absolute distance, `{ anchor }` a vertex index (`2.5` is halfway along the segment after anchor 2) and `{ subpath }` a subpath index. `pace` (`TrimPace`) says what a fraction is a fraction of: `'length'` (the default) moves at constant speed, and `'anchor'` gives every segment an equal share. An edge omitted is the path's start or end, and a window whose start is at or past its end draws nothing. Lengths are exact arc lengths in the path's own space, so the cut doesn't move with zoom or flattening tolerance. Tween `end` from 0 to 1 to draw a line on, then `start` after it to draw it off.
  
  `markerStart` and `markerEnd` sit at each visible run's ends, so an end arrow rides the growing line; a run cut from a closed subpath takes neither. `markerMid` shows on the vertices inside the window. Dashes keep the pattern the untrimmed stroke has, so drawing on reveals the pattern rather than sliding it. Picking hits only the visible part of the stored trim. SVG and PDF export write the visible geometry, with curves split rather than flattened. SVG also writes `stroke-dashoffset` where a run starts mid-pattern. Import recovers no trim. Outlined text ignores its stroke's trim, since each glyph is stroked on its own.
  
  To animate a trim without ops or undo, `Animator.trimOverrides` is a `TrimOverrideRegistry` (with `TrimOverride` and `TrimEdge`), read at draw time the way vertex-color overrides are. `<SceneCanvas animator>`, `<SceneViewCanvas animator>` and `MinimapCanvas` paint it and repaint when an override is set or cleared. `renderSceneToCanvas`, `renderSceneToPixels` and `createPathLayer` take `trimOverrides` beside `colorOverrides`. core exports both as one `PaintOverrides` type, which each of those argument types extends. `NodePaintCtx.trim` and `NodeInk.trim` carry a node's trim to its painter. In diagrams, `EdgeStyle.trim` trims an edge, and `DiagramViewProps.animator` animates it by the edge's scene node id. The draw.io, Mermaid and DOT writers warn when they drop a trim, and the scene reader reads it back.
  
  New exports:
  
  - paint: `StrokeTrim`, `TrimAt`, `TrimPace` and `strokeTrimKey`, a stable cache key per trim. core re-exports the three types.
  - geom: `lengthTable`, `pathLengthTable`, `LengthTable`, `LengthRun`, `LengthSpan`, `lengthAtAnchor`, `anchorAtLength`, `lengthAtSubpath`, `lengthAtSegmentFraction`, `closingAnchor` and `pointAtLength`: exact pen-order arc length over 2D or 3D runs of lines and Bézier curves. Also `curveSpan`, `lengthAtCurve`, `runSegments`, `CurvePosition` and `CurveSpan`, which name a place on a path as a segment and curve parameter so every flattening cuts at the same point. Also `segmentLength(coords, dim, a?, b?)` and `segmentTAtLength(coords, dim, length, total?)` over flat control points, and the new fields `StrokeHitTestOptions.span` and `Polyline.closeAnchor`. In `geom/tessellate`: `polylineAtCurve` and `PolylinePlace`. In `geom/3d`: `pointAtLength3`.
  - stroke: `resolveTrim`, `trimSpan`, `trimmedPath`, `TrimmedPath`, `trimmedRuns` and `TrimmedRun`. `splitForDash` takes an optional `phase`.
  - animator: `ColorOverrideRegistry.subscribe`.
  - svg: `SvgStroke.trim` and `SvgStroke.dashOffset`. svg now depends on `@weasel-js/stroke`.
  
  Breaking and behavior changes:
  
  - `buildSceneViewCommands` (core) takes a `PaintOverrides` object as its seventh argument instead of a `ColorOverrideRegistry`. Pass `{ colorOverrides }` where you passed the registry.
  - `ColorOverrideRegistry.has(id)` (animator) no longer counts a target that was asked for and never moved. It is true only for an override from `set`, or for a target an animation has committed.
  - `measurePath` and `pointAlongPath` (geom) now measure exact arc length rather than a flattening. Lengths and points move by up to a few hundredths of a unit on curved paths, and a label at 0.5 now sits where a trim at 0.5 cuts. `flattenTolerance` now affects only the headings and the `nearest` search.
  - Rounded corners are measured by their exact arc length rather than by a fixed 32-step table, so corner segment lengths change slightly.
  - `pathThroughPoseFrame` (geom) rounds a path's `corners` before applying a stretch or skew, as the renderer does, and returns them already rounded. A uniform frame still keeps them as corners.
  - `extractPolylines` records, in `closeAnchor`, the anchor of a closing point it drops as a duplicate of the first.
  - Diagram edges whose style sets no width now draw at `EDGE_STROKE_WIDTH`, 1.5, instead of 2 (`DEFAULT_EDGE_STROKE` and `themeEdgeStroke`).
  - `svgPaintFromKit`, `svgStrokeFromKit` and `SvgKitPose` moved to their own module in svg; they are still exported from the package root.
- Updated dependencies [63056ee]
- Updated dependencies [f9cfd00]
  - @weasel-js/paint@1.16.0
  - @weasel-js/geom@1.16.0
  - @weasel-js/clock@1.16.0
  - @weasel-js/react@1.16.0
  - @weasel-js/registry@1.16.0

## 1.15.2

### Patch Changes

- a4138b6: `@weasel-js/geom` states the nearest point of a segment, point distance and lerp once, in any
  dimension, and every tier answers through that one rule.
  
  - `@weasel-js/geom/nd` adds `segmentT`, `closestPointOnSegment`, `pointSegmentDist`,
    `pointSegmentDist2`, `distance`, `distance2` and `lerp` over plain number arrays.
  - The root barrel adds `segmentT` and `pointSegmentDist` over loose scalars, which allocate nothing,
    beside the existing `pointSegmentDist2`; `distance`, `distance2` and `lerpPoint` over `Point`; and a
    scalar `lerp`.
  - `@weasel-js/geom/3d`'s `closestPointOnSegment` and `lerp` now go through the same rule, so a planar
    problem gets the same numbers in 2D, 3D and `nd`.
  
  A segment's parameter is clamped to [0, 1] and is 0 on a zero-length segment; at `t = 1` the nearest
  point is the far end exactly. `nearestOnLine` and the private copies in core's measurement hit test,
  animator's auto-skinning, diagram's route and label code, stroke's edge test, path-tools'
  extend-to-meet and guides' layout snaps now call these, so their distances can move by a rounding
  step (`Math.hypot` became a square root of the summed squares).
  
  Corner shapes (`cornerShapePieces`) now fit the true superellipse within `CORNER_FIT_TOLERANCE` for
  every finite `k`. Past `|k| ≈ 9` they strayed up to nine times the tolerance off the curve's straight
  legs, because the fit stepped in an angle that crowds those legs into less than a double resolves;
  it now steps evenly along each leg. The same corners draw with about a third fewer cubics.
- Updated dependencies [507f539]
- Updated dependencies [c6edab2]
- Updated dependencies [a4138b6]
- Updated dependencies [5a0375b]
- Updated dependencies [f1906a8]
- Updated dependencies [e804540]
- Updated dependencies [6544399]
- Updated dependencies [5f6111b]
  - @weasel-js/paint@1.15.2
  - @weasel-js/geom@1.15.2
  - @weasel-js/react@1.15.2
  - @weasel-js/registry@1.15.2
  - @weasel-js/clock@1.15.2

## 1.15.1

### Patch Changes

- 2992b55: Dependency updates: `@msb235/blits` 0.16.1 (core, animator, clock, labkit), `earcut` 3.2.4 (core, geom's peer
  range, labkit), `react-aria` 3.53.1 and `react-aria-components` 1.22.1 (ui), and `magic-string` 1.4.5, `oxc-parser`
  0.156.0 and `unplugin` 3.7.0 (icons-plugin). geom's `earcut` peer is an exact pin, so a consumer installing geom
  beside its own `earcut` needs 3.2.4.
- Updated dependencies [2992b55]
  - @weasel-js/geom@1.15.1
  - @weasel-js/clock@1.15.1
  - @weasel-js/paint@1.15.1
  - @weasel-js/react@1.15.1
  - @weasel-js/registry@1.15.1

## 1.15.0

### Patch Changes

- Updated dependencies [b7d362d]
- Updated dependencies [a95d3a4]
- Updated dependencies [30bf607]
- Updated dependencies [48b6c4c]
- Updated dependencies [fce0494]
  - @weasel-js/geom@1.15.0
  - @weasel-js/clock@1.15.0
  - @weasel-js/paint@1.15.0
  - @weasel-js/react@1.15.0
  - @weasel-js/registry@1.15.0

## 1.14.2

### Patch Changes

- Updated dependencies [4bba14d]
  - @weasel-js/registry@1.14.2
  - @weasel-js/clock@1.14.2
  - @weasel-js/react@1.14.2
  - @weasel-js/geom@1.14.2
  - @weasel-js/paint@1.14.2

## 1.14.1

### Patch Changes

- @weasel-js/clock@1.14.1
  - @weasel-js/geom@1.14.1
  - @weasel-js/paint@1.14.1
  - @weasel-js/react@1.14.1
  - @weasel-js/registry@1.14.1

## 1.14.0

### Patch Changes

- cc0e73a: `useAnimator` takes an optional `clock`, a `ClockHandle` from `@weasel-js/clock`. Given one, the animator runs no frame loop of its own: it advances when the clock moves, reading its time from the clock, so the clock's pause, rate, seeking, `holdAt` and visibility gating govern it, and the host's `useClockLoop` syncs it. When the clock goes back, by a seek or a negative rate, the running animations play backward to the time it stands at; one that has ended meanwhile, at its end or back at its start, does not come back. Without a clock nothing changes. This adds API.
- a58fb4f: Every reader of a `PolygonPath`'s coords now reads them where its `origin` puts them: hit-testing and marquee/lasso picking, distance, anchors (`pathToAnchors`, anchor editing, corner expansion and restore), the booleans, `pathToD` and SVG export, cubic contours, puppet meshes, pose interpolation, derived parts, path warps, diagram connectors, and skinning. `translatePath` and `rotatePathAround` move the origin rather than the coords, and `anchorsToPath` given `like` writes back from its origin. This adds API: `worldCoords`, `pathPoint`, `originOf`, `addOrigin` and `coordsFrom` read and write coords in a path's own space.
  
  Paths far from 0 now get an origin where they are made: past `ORIGIN_THRESHOLD` (16,384), `anchorsToPath` without `like` (the pen tool), `pathFromD`, the booleans, and SVG import measure the path from `originFor`, the rounded center of its points. `PathBuilder.autoOrigin()` and `transformPath`'s `{ autoOrigin: true }` opt a producer in. A path near 0 is built as before.
- Updated dependencies [e1bbdcd]
- Updated dependencies [9912c13]
- Updated dependencies [3d36f5e]
- Updated dependencies [e974dba]
- Updated dependencies [30582cb]
- Updated dependencies [2999820]
- Updated dependencies [b142892]
- Updated dependencies [6d5f7c2]
- Updated dependencies [14f8583]
- Updated dependencies [783756a]
- Updated dependencies [b0a55a6]
- Updated dependencies [e7fca17]
- Updated dependencies [a58fb4f]
- Updated dependencies [8e6ed97]
- Updated dependencies [6b1b532]
- Updated dependencies [9ef7751]
- Updated dependencies [34a364e]
- Updated dependencies [2e4943e]
- Updated dependencies [8e2c8c8]
- Updated dependencies [4f68c3a]
- Updated dependencies [78213f7]
- Updated dependencies [0fc0e50]
- Updated dependencies [dc6f83a]
- Updated dependencies [97d889f]
- Updated dependencies [9adc0cd]
- Updated dependencies [24e03ff]
- Updated dependencies [b43c94c]
- Updated dependencies [dfdc8a6]
- Updated dependencies [e23101b]
  - @weasel-js/paint@1.14.0
  - @weasel-js/clock@1.14.0
  - @weasel-js/geom@1.14.0
  - @weasel-js/react@1.14.0
  - @weasel-js/registry@1.14.0

## 1.13.0

### Patch Changes

- 38d5ad1: Depend on `@msb235/blits` 0.12.0, which has no breaking changes from 0.11.0. Its fixes make a single `fn` voice over many subjects, the shape weasel's animator uses, cheaper per frame.
- Updated dependencies [7e5f9e3]
- Updated dependencies [c7516cd]
- Updated dependencies [8c39126]
- Updated dependencies [769eef8]
- Updated dependencies [4c113da]
  - @weasel-js/geom@1.13.0
  - @weasel-js/paint@1.13.0
  - @weasel-js/react@1.13.0
  - @weasel-js/registry@1.13.0

## 1.13.0-rc.0

### Patch Changes

- 38d5ad1: Depend on `@msb235/blits` 0.12.0, which has no breaking changes from 0.11.0. Its fixes make a single `fn` voice over many subjects, the shape weasel's animator uses, cheaper per frame.
- Updated dependencies [7e5f9e3]
- Updated dependencies [c7516cd]
- Updated dependencies [8c39126]
- Updated dependencies [769eef8]
- Updated dependencies [4c113da]
  - @weasel-js/geom@1.13.0-rc.0
  - @weasel-js/paint@1.13.0-rc.0
  - @weasel-js/react@1.13.0-rc.0
  - @weasel-js/registry@1.13.0-rc.0

## 1.12.0

### Patch Changes

- Updated dependencies [dbd6711]
- Updated dependencies [b571ad6]
- Updated dependencies [13e597d]
- Updated dependencies [400b393]
- Updated dependencies [40d87f7]
- Updated dependencies [78f29de]
- Updated dependencies [2c52cc5]
- Updated dependencies [94ebd35]
- Updated dependencies [3bf5edb]
- Updated dependencies [91a1d84]
  - @weasel-js/geom@1.12.0
  - @weasel-js/paint@1.12.0
  - @weasel-js/react@1.12.0
  - @weasel-js/registry@1.12.0

## 1.11.1

### Patch Changes

- 768be71: Depend on `@msb235/blits` 0.11.0, where stopping an animation no longer costs time in step with how many are running. blits' `loop` now defaults to one pass; no voice weasel cues depends on it, since each is either a motion (a tween or a spring) or a patch with no duration, and blits ignores `loop` for both.
- Updated dependencies [4d99526]
- Updated dependencies [e30f4df]
- Updated dependencies [13fc67f]
- Updated dependencies [50da815]
- Updated dependencies [0f455dc]
- Updated dependencies [15efc86]
- Updated dependencies [07b686c]
- Updated dependencies [041bc38]
- Updated dependencies [2b267d5]
- Updated dependencies [8f2c044]
- Updated dependencies [71d4416]
- Updated dependencies [cee04b9]
- Updated dependencies [e1eeb08]
  - @weasel-js/geom@1.11.1
  - @weasel-js/react@1.11.1
  - @weasel-js/paint@1.11.1
  - @weasel-js/registry@1.11.1

## 1.11.0

### Patch Changes

- 6a53aaa: Holds cost a frame much less. A hold on a target table's row keeps its value and weight in the table's own arrays, and the table shows its held rows in the same pass that shows its moving ones: at 10,000 rows, a hold whose value is a function went from about 730 to 100 ns a row a frame, and one of plain values from 12 to 4. A timeline track or rig clip with a constant weight is read only when the playhead moves it.
  
  `animator.holdRows({ table, rows?, weight?, axes? })` holds many rows of a table at once. Its handle's `values` (laid out as `table.committed`) and `weights` (one a row) are written in place, then shown with `touch()`; each row is a hold like any other, mixed with the row's other holds, covering the moves behind it, and committing what it showed when released or canceled. A row stopped through its target, or removed from the table, is let go of.
- 193ba96: A loop played backward now runs back through every pass before the one in flight, not just that one. Once the pass in flight is back at its start, the loop starts the pass before it at its end and plays it back, down to the start of pass 0, where it ends and `onDone` runs. The factory is handed each earlier pass's own index, and turning the loop forward again partway carries on from there. A tween, with `onTick` or on a target, starts at its end when a loop playing backward starts it, and a loop with a `count` started that way starts its last pass at that pass's end. A spring, a decay, a timeline, or a stagger started by such a pass starts at its start as before.
- 09c3e5f: A time scale below 0 plays an animation backward. `setTimeScale(-1)` on a handle, by key with `setTimeScaleByKey`, or on the animator runs each animation's clock back toward its start, while the animator's own clock goes on forward. Run back to its start, an animation ends there as it ends at its end going forward: a tween or spring on a target commits its start value, one with `onTick` is handed its `from` last, and `onDone` runs. A timeline's playhead runs back through the laps it has looped and ends at 0, firing no events on the way; a stagger ends once what it has in flight is back at its start. An animation started while the animator plays backward is at its start already, and ends at once. A time scale that is not a finite number is still refused.
- 535aaaa: A target table row with a tween or spring behind a hold is shown by the table's own pass. Such a row was read by itself every frame, at a single target's cost, and so was one where a hold had been released over a move or a stopped animation had left something beside a hold; at 10,000 rows a tween under a hold went from about 5.6 µs a row a frame to 0.04.
- 63b310c: Icons are named, not drawn, by the code that uses them. This is breaking.
  
  `@weasel-js/icons` is new. An icon is a qualified name, `namespace:name` (`core:undo`, `ui:close`, `path-tools:reversePath`), held as an `IconRef`. Each package's `icon()` makes one and qualifies its own bare names: in core, `icon('undo')` is `core:undo`. A registry supplies the glyphs: mount `<IconRegistryProvider icons variants>` from `@weasel-js/core` at the app root, or give `<WeaselProvider>` its new `icons` and `iconVariants` props. Core, ui and path-tools each publish their table at `./icons` (`import { icons } from '@weasel-js/ui/icons'`). A name no registered table holds draws a placeholder and warns in development, and draws nothing in production.
  
  `@weasel-js/icons-plugin` is new too. Its build plugin, `weaselIcons`, ships only the glyphs a build names. In an app's vite, rollup or rolldown build, `weaselIcons.vite({ mode: 'app' })` serves `virtual:weasel-icons`, holding the glyphs named by the app and by the weasel packages it imports, and fails the build on a name no table holds. `virtual:weasel-icons/all`, `/<namespace>` and custom variants each load as their own chunk, asked for with `useIconVariant(name)`. Types for the virtual modules are at `@weasel-js/icons-plugin/virtual`. The plugin is its own package so that installing `@weasel-js/icons` does not install a native parser. Core's and ui's `dist` is no longer minified, so the `@icon` annotations the plugin reads survive; a consumer's bundler minifies.
  
  What breaks:
  
  - routing: `Action.icon`, `ActionVariant.icon`, `ActionItem.icon` and `ToolPresentation.icon` take an `IconRef` from `icon()`, not a React node. So does `useCommand`'s `icon` option, which no longer takes a function read each time the command shows.
  - prefs: `PrefBase.icon` and an enum option's `icon` take an `IconRef`, not a free string. A schema saved with bare names, such as `"icon": "close"`, now draws nothing for them and warns in development; write `"ui:close"`.
  - core, ui and path-tools: the `…Icon` components are removed; draw `<Icon name={icon('core:rect')} />` instead. `NudgeAnchorsIcon` and its `dir` prop become four glyphs, `core:nudgeAnchors` (pointing right), `core:nudgeAnchorsUp`, `core:nudgeAnchorsDown` and `core:nudgeAnchorsLeft`. Core's `PaintKindEntry.icon` and `PaintKindFamily.icon` take an `IconRef`. Core's `ACTION_GLYPHS`, `IconProps` and `ActionGlyphProps` are gone, and so are ui's `ICON_PATHS`, `ICON_FILLS`, `ICON_GROUPS`, `MARK_ICONS`, `IconName`, `MarkIconName`, `FillableIconName` and `ActionIconSource`.
  - ui: `<Icon name>` and `mark`, `actionIcon` and `ActionBar`'s `icons` take `IconRef`s, and `isFillable` takes a glyph. `resolveIcon` draws a ref, or a qualified string read from data. `iconFromData(value)` reads a name from data as a ref, warning once in development about a bare one.
  - labkit: `CommandItem`, `ToolItem`, `ViewportControl` and `TrialTool` take an `IconRef` as `icon`, and so does `ConfigOption.icon`. `IconComponent`, the nine ui icon components labkit re-exported, and its `ICON_PATHS` and `IconName` are gone.
  - forge: `GlobalDeclaration.icon` takes an `IconRef`. `FrameSetup.icons` registers an app's own tables in every frame. A story's `control.icons` argTypes option takes qualified names (`'ui:statusSuccess'`); a bare `'statusSuccess'` now draws nothing.
  
  `@weasel-js/registry` exports `isDev()`, which `@weasel-js/react` re-exports. It reads `process.env.NODE_ENV`, which a production bundle folds to `false`, and the development diagnostics in core, routing, ui, labkit, renderer and animator all read it.
- 36eca7a: Breaking: `useAnimator` moved to `@weasel-js/animator/react`; the root entry has no React. `@weasel-js/core/math` no longer reaches routing or animator in its types. geom exports `FramedBox`. New `@weasel-js/font/metrics` entry carries `parseBmFont`, the face-metric readers and `cssFamilyName` with no DOM in its types, and `@weasel-js/diagram/layout` measures through it, so neither it nor `@weasel-js/diagram-elk` needs a browser. `faceMetricsOf` takes any value with `entry` and `outlineFace`, a `ResolveResult` included.
- Updated dependencies [304f53a]
- Updated dependencies [60d8e39]
- Updated dependencies [ed0e096]
- Updated dependencies [5338358]
- Updated dependencies [6072e93]
- Updated dependencies [53ba41a]
- Updated dependencies [7162a7a]
- Updated dependencies [765cd31]
- Updated dependencies [8374354]
- Updated dependencies [5adbb76]
- Updated dependencies [63b310c]
- Updated dependencies [ebb8804]
- Updated dependencies [c6a0a52]
- Updated dependencies [ad0b069]
- Updated dependencies [d32cb70]
- Updated dependencies [fb75358]
- Updated dependencies [7cbedd8]
- Updated dependencies [c17c978]
- Updated dependencies [a4c99c1]
- Updated dependencies [c53b0ae]
- Updated dependencies [c4840ed]
- Updated dependencies [616a4b2]
- Updated dependencies [0677769]
- Updated dependencies [974682d]
- Updated dependencies [7afe8cd]
- Updated dependencies [71c079d]
- Updated dependencies [dcca70c]
- Updated dependencies [5f12888]
- Updated dependencies [d18df3e]
- Updated dependencies [46c731d]
- Updated dependencies [36eca7a]
- Updated dependencies [c1680fd]
- Updated dependencies [0430dcc]
- Updated dependencies [1be2ea9]
- Updated dependencies [c2048de]
- Updated dependencies [9073669]
- Updated dependencies [f082c83]
- Updated dependencies [db8c16e]
- Updated dependencies [4df0749]
- Updated dependencies
- Updated dependencies [365ab72]
- Updated dependencies [7a31f9d]
- Updated dependencies [4cec295]
- Updated dependencies [1faab2d]
- Updated dependencies [d705830]
- Updated dependencies [398d71e]
- Updated dependencies [329aa39]
  - @weasel-js/registry@1.11.0
  - @weasel-js/geom@1.11.0
  - @weasel-js/react@1.11.0
  - @weasel-js/paint@1.11.0

## 1.10.1

### Patch Changes

- 3fda6e6: `ClipValue`'s object arm is `object`, so a pose typed by an interface (`RectPose`, a `TaggedTypedArray`) is a clip key's `value` without a cast. It was an index signature, which no interface satisfies. Breaking for code that read a member straight off a `ClipValue`: narrow it to its own type first. `toClip` still refuses a value JSON cannot round-trip.
- 886380f: Each README's "API reference" link now opens the package's page on the site, `https://orochi235.github.io/weasel/#pkg/<name>`, where it used to open the TypeDoc site at `/weasel/api/`, which is no longer built. A file comment that sat on an `export { … }` list is now marked as the file's, so an entry's description no longer shows up as the summary of each function the entry re-exports. No code changed. `@weasel-js/labkit` drops `vitepress` from its devDependencies, which nothing used.
- bd6c203: A timeline frame that skips whole laps fires the same events under `loop: n` as under `loop: true`: the tail of the lap it left, then the lap it lands in, and nothing of the laps in between. Under a lap count it used to fire every skipped lap's events in full, and to report one `lap` to `animator.watch` per lap skipped; it now reports one, carrying the lap reached. Breaking for a handler that counted on a late frame replaying each lap.
- Updated dependencies [cbd5b4d]
- Updated dependencies [aaa2b4f]
- Updated dependencies [c7b7ed5]
- Updated dependencies [ee59ccd]
- Updated dependencies [b8bfb2d]
- Updated dependencies [35c4879]
- Updated dependencies [9eefcc7]
- Updated dependencies [886380f]
- Updated dependencies [d8b51a4]
- Updated dependencies [62e766c]
- Updated dependencies [ab9ea7a]
- Updated dependencies [e962494]
- Updated dependencies [10c5d41]
  - @weasel-js/geom@1.10.1
  - @weasel-js/react@1.10.1
  - @weasel-js/paint@1.10.1
  - @weasel-js/registry@1.10.1

## 1.10.0

### Patch Changes

- 96a63de: add `@weasel-js/animator`: the animator moved out of core. `useAnimator`, `createTarget`, `createTargetTable`, the timeline tracks and `sampleTrack`, the skeleton math (`resolveSkeleton`, `skeletonAxes`, `jointAxes`, `solveIk`, `mirrorPose`, `IDENTITY_JOINT`), the vertex-color helpers and `ColorOverrideRegistry`, `createSlew`, and every animator type (`Animator`, `AnimationHandle`, `TimelineHandle`, `Target`, and the rest) are exported from it and no longer from `@weasel-js/core`. Breaking: import those names from `@weasel-js/animator`. It needs geom, paint, react, and registry, and nothing of the scene.
  
  core keeps what moves a scene with it: `tweenPose`, `springPose`, `staggerSpringPose`, `createPoseTarget`, `momentum`, the `animate*` adapter wrappers, `useAnimatedReflow`, `bindRig`, and `useRig`, and still exports the easings from geom. The animator also exports `axesOf`, which gives the axes of a number, an array of numbers, or an object of numeric fields.
  
  `@weasel-js/ui`, `@weasel-js/diagram`, `@weasel-js/d3`, `@weasel-js/minimap`, and `@weasel-js/labkit` take the animator as a peer beside core. labkit leaves it out of its bundle, as it does core: the animator keeps its record of each target in module scope, so an app has to hold one copy.
- 7140b5a: Adds API: a hold or a timeline track names the axes it holds. `HoldOptions.axes` and `SampledTrack.axes` take a name wherever they took an index: a plain object's field, `animator.hold({ target, value, axes: ['y'] })`, a rig's joint, `axes: ['armL']`, or one axis of a joint, `axes: ['armL.rotation']`. Names are typed against the target's value where it has fixed fields, and one the target has no axis for throws as the hold starts.
  
  A target's axes carry the names: `TargetAxes.names` is one name per axis, where a dot makes a path that a shorter name reaches as a whole. `axesOf` names a plain object's axes by its fields and `skeletonAxes` names a pose's `<joint>.<field>`; axes written by hand name theirs by setting `names`. `target.axisIndexes(['y'])` answers the indexes for a caller that wants the numbers, and `jointAxes` goes through the same lookup. `AxisName` and `AxisRef` are the types.
  
  Adds API: the stagger builder moves targets. `.tween` and a new `.spring` move each item where the items are targets, `animator.stagger(targets, 80).spring({ to: (target) => ..., preset: 'wobbly' })`, or the target a `target` option names for the item, one for them all or a function of the item. Both keep the form that hands values to `onTick`, and `.tween` there takes an `interpolator`. The option types are `StaggerTargetTweenOptions`, `StaggerTargetSpringOptions`, and `StaggerSpringOptions`.
  
  Breaking, within this unreleased surface: a clip's axis names no longer go through the binder. `ClipBinder.axes`, `SampledTrack.axisNames`, and `sceneClipAxes` in `@weasel-js/core` are gone, since a rig's target answers its own joint names; drop `axes` from a binder and a clip naming joints plays as before. `bindClip` now also throws on a numeric axis out of the target's range, where that used to wait for the playhead to reach the track.
- 126116b: A clip can hold a path. `toClip` used to throw on a key whose value has a typed array in it, which is every `Path`. It now writes each one as its type's tag and its numbers, `{ __ta: 'f32', data: [...] }`, at any depth of the value, and `bindClip` makes it the typed array again, so a track tweening a path-shaped pose goes through `JSON.stringify` and `JSON.parse` and back. An event's `data` is passed as written, as before.
  
  Changed behavior: `bindClip` now copies each key's value where it used to share it with the clip, so a plain object in a key's value that has `__ta` and `data` members of that shape is read as a typed array.
  
  Adds API in `@weasel-js/geom`, where the encoding lives: `tagTypedArrays(value)` and `reviveTypedArrays(value)` copy a value with its typed arrays tagged or made again, `typedArrayReplacer` is the first as a `JSON.stringify` replacer, and `tagTypedArray` and `untagTypedArray` do one array. Every number array type is covered: `Int8Array` through `Float64Array`, `Uint8ClampedArray` included. The types are `TaggedTypedArray`, `TypedArrayTag`, and `NumberTypedArray`.
- 9296fb4: Adds API: a clip can name the part of a target a track holds. `ClipSampledTrack.axes` takes names as well as numbers, `axes: ['armL', 'foreL']`, which the track's target resolves against its own axes, so a track over some of a rig's joints holds the same joints after the skeleton's joint order changes. The live track carries the names as its `axes`, and `toClip` writes them back. `bindClip` throws when a track names axes and has no target, or names one its target does not have.
  
  Numbers go on working as positions in the target's axes, for a target that has no names, and a clip written with them binds as before.
- 6ba0496: Adds API: a clip can name a track's weight. `ClipSampledTrack.weight` takes a name as well as a number, `weight: 'fade'`, and `bindClip` asks the new `ClipBinder.weight(name)` for the function it stands for, read each frame as a function `weight` on a live track is. That is what a crossfade between clips needs: the clips stay data and the fade is the binder's. The live track keeps the name in the new `SampledTrack.weightName`, and `toClip` writes it back; a function weight with no `weightName` still throws. `bindClip` throws on a name the binder does not resolve.
- 7bac60f: A timeline's `subscribe` and `subscribePlayback`, and `animator.watch`, now notify through `createEmitter`. Each already kept going past a listener that throws; the logged message changes to `weasel: a subscriber threw`. A listener added during a notify now waits for the next one, where it used to be called in the same pass.
- fb715f4: A listener that throws no longer stops the listeners after it, or throws into whatever caused the notify, in these stores: `createRigEditState`, the bone, weight, and slice tools' overlays, the view registry, a canvas renderer lease's `subscribeRestored`, and the animator's `onTick`. Each now notifies through `createEmitter`, so the error goes to `console.error` as `weasel: a subscriber threw`; `onTick` already kept going, and its message changes to that one. A listener added during a notify now waits for the next one.
- 1bd7fdc: Starting an animation under a `cancelKey`, and stopping a target, no longer cost more the more animations are running. Each searched the animator's whole table: a start for whoever held its key, `target.stop()` and a table's `remove(row)` for the animations on the target, and `cancelKey`, `isActive(key)`, `pauseKey`, `resumeKey`, and `setTimeScaleByKey` likewise. The animator now keeps its animations by key and by target. With 10,000 tweens running and 100 restarted a frame, a keyed start took 434 µs and takes 12, a cancel by key 325 µs and now 83, and a `target.stop()` 381 µs and now 69 (`node tests/perf/target-reads/run.mjs churn 10000 keyed` and `... churn 10000 stop`, one run each before and after on a machine busy with other work). What a cancel still costs is blits forgetting the voice. Nothing a caller sees changes.
- d58d2e8: animator: a hold covers the move an animation's destination makes in the committed value. `tween({ target, to })` or `spring({ target, to })` started under a hold used to jump the value on screen by the hold's weight times the travel and settle back; now a full hold shows none of it and a hold at 0.5 shows half, with no jump. A coast, a spring pushed where it stands, and a `from` away from the committed value still add on top of the hold. This changes what shows: a tween with no `from` no longer plays over a full hold, a tween or spring canceled under a hold commits its remaining move at once where it used to wait beside the hold, a hold released with a commit takes the share it covered of each move with it, and a spring's `setTarget(null)` commits where the spring had brought the value before it coasts.
- 3adb0d9: A hold costs about a third less each frame. Reading a target's holds built some eight small arrays and objects per target per frame: two copies of the committed value, a copy of each hold's value, and the fold's own working arrays. It now builds one. With 10,000 target table rows each under one hold, a frame took 10.3 to 10.7 ms and takes 6.8 to 7.4; with 1,000, 0.54 to 0.61 ms and now 0.29 to 0.30 (`node tests/perf/target-reads/run.mjs table 10000 held`, plain Node on one machine). What a held target shows is unchanged.
- d02d059: animator: a time scale below 0, or `NaN`, is refused where it is set, on `setTimeScale`, a handle's `setTimeScale`, and `setTimeScaleByKey`. It used to be accepted and then throw from the next frame (`RangeError: blits: sync went back`).
- 3558fbb: Adds API: a timeline can be saved and loaded. A `Clip` is a timeline as data: `{ version: 1, tracks, duration? }` with keys, easings by built-in name or bezier points, and names wherever a live timeline holds a function or a target. `bindClip(clip, binder)` answers the `{ tracks, duration }` `animator.timeline` takes, resolving each sampled track's `target` and `interpolate` and each event's `name` through the binder, and throws on a name the binder does not know. `toClip({ tracks, duration })` reads a live timeline back into a clip, `handle.tracks()` included, so an animation changed in `<AnimatedTimeline>` can be saved.
  
  A live track now says what it is as well as what it does: `SampledTrack` has `targetName` and `interpolateName`, and `TimelineEvent` has `name` and `data`. `bindClip` sets them and a track written by hand can set them too. `toClip` throws, naming the track, on what a clip cannot hold: a target or `interpolate` with no name, an `onTick`, an `interpolator`, a function for `weight`, a function easing that is not a built-in, or a value JSON would not read back, such as a typed array.
  
  In `@weasel-js/core`, `sceneClipTargets(scene, { rigs })` is a binder's `target` for a scene: `pose:<node id>` is that node's pose target and `rig:<name>` the target of the rig given under that name.
- fa0ecbe: A frame of the animator no longer walks every moving target to clear what its animations started, stopped, or redirected since the last frame: it clears the targets that changed. With 10,000 tweens running and nothing restarted, five runs of a frame read 0.73 to 0.93 ms where they read 0.99 to 1.38 (`node tests/perf/target-reads/run.mjs table 10000 idle`, plain Node on one machine). Nothing about what a target shows changes.
- 32e243f: Adds API, in `@weasel-js/animator`: pure edits to a `Skeleton`, each answering a new one. `moveJoint(skeleton, name, x, y)` rests a joint at a point, worked back through its parent's frame, and the joints under it move along. `addJoint(skeleton, parent, x, y, name?)` adds a joint at a point under a parent or as a root. `removeJoint(skeleton, name)` removes a joint and everything under it and says which names went, and `dropSkinJoints(skin, names)` takes those joints' weights out of a skin. `jointPositions(skeleton)` answers where each joint rests and `jointAt(skeleton, x, y, reach)` the joint nearest a point.
- 233f856: Adds API, in `@weasel-js/animator`: the first piece of skinning, where one path bends with a skeleton. `skinPath(path, skin, motions)` moves each point of a path to where its joints' motions since the bind pose would carry it, averaged by weight, and answers a new path. A `Skin` is one weight array per joint name, indexed by point: every coordinate pair of a polygon path's `coords`, curve handles included, or a rect's four corners. `motionsFromRest(skeleton, world)` turns the joint world transforms `resolveSkeleton` or `Rig.world()` answers into those motions. `autoSkin(path, skeleton, { power, max })` makes a skin from each point's distance to the bones at the bind pose; a joint with no child gets no weight, so a limb needs an end joint.
  
  Nothing draws a skinned path yet: these are the pure functions the rig will call.
- 4b0a7d7: A spring or a coast on a target, given no `onTick`, is no longer ticked every frame to ask whether it has come to rest. It is ticked when it first could be at rest, worked out from how fast its damping can take its energy away, and again each time that turns out to be too soon: a handful of ticks over its life, where there was one a frame. Retargeting or pushing it works the time out again. Nothing a caller sees changes: it shows the same values and ends on the same frame. One with an `onTick` is ticked every frame as before.
- 5c9d69f: A hold of plain values costs a frame about what a finished tween does. `animator.hold({ target, value, weight })` with neither given as a function used to be read every frame like any other hold; its target is now read again only when the hold is touched, when another hold joins or leaves the target, or when the committed value under it moves. With 10,000 target table rows each under one such hold, a frame took 22.0 ms and takes 0.6 to 3.5; with 1,000, 0.52 ms and now 0.05 to 0.07 (`node tests/perf/target-reads/run.mjs table 10000 held`, plain Node, one run before and three after on a machine busy with other work, which is why the range is wide). A hold whose `value` or `weight` is a function is read every frame as before (`... table 10000 heldfn`), and so is a plain one while it shares its target with one.
  
  One thing changes for a caller: a `value` passed as an array or object and then written in place used to show at the next frame the animator ran. It now shows when `handle.touch()` is called.
- b8eba2f: A target table can keep `shown` as a `Float32Array`. `createTargetTable({ axes, shown: Float32Array })` has the animator's pass fill 32-bit floats, so a painter uploads `table.shown` as it stands and makes no copy a frame; `table.committed` stays a `Float64Array`, and the default for `shown` is unchanged. This adds API: the `shown` option, a type parameter on `TargetTable` and `TargetTableOptions` naming the array (default `Float64Array`, so existing uses read as before), and the exported `ShownArray` type. The option's name and shape were chosen on an agent's judgment.
- 222fd80: A frame no longer calls every animation. A tween on a target with no `onTick` has nothing to do until it ends, and a hold has nothing to do at all, so neither is ticked on a frame: the first is woken when its own clock reaches its duration, pauses and time scales counted. A frame also calls only the moving targets that have a `show`. With 10,000 tweens running on targets nothing reads, a frame took 1.25 ms and takes 0.28; with 10,000 target table rows each under a hold of plain values, 0.85 ms and now 0.30 (both trees' animators run in one process in alternating blocks of frames, fastest block of each, on a machine busy with other work; `node tests/perf/target-reads/run.mjs table 10000 idle` and `... held` time the same frames alone).
  
  Each animation's clock is now read off the animator's own, not summed frame by frame, which changes one thing a caller can see. Animations started while the animator is idle used to be charged the wait for the first frame each from its own start; they are now all charged from the first one's start, as their values already were. Two tweens of one duration started a few milliseconds apart before any frame therefore end on the same frame.
- 70cf20d: A paused looping timeline seeked to its `duration` stays there. It used to wrap to 0 and count a lap on the next frame, so a scrubber dragged to its right end showed the start. The lap is counted, and the events at the end fire, once the timeline plays again. A paused seek past `duration` still wraps.
- 90f8ec4: Adds API: types that documented exports already named, and that a consumer could not import, are now exported. `@weasel-js/core`: `CameraProps`, `CanvasViewState`, `CanvasLayers`, `SceneSlotLayers`, and `OpsApplier`. `@weasel-js/animator`: `Naming`. `@weasel-js/gestures`: `Point`. `@weasel-js/ui`: `LiveControl`, `OnTokenChange`, and `OptionKey`, the `string | number` a `Select`, a `ComboBox`, and `useAsyncOptions` each declared privately as `Key`.
  
  Adds API: `strokeRegion` in `@weasel-js/core`, the region a stroke covers along a path, which `applyOutlineStroke`'s documentation pointed at and `StrokeRegionOptions` already described.
- 0cef6a3: Animated vertex colors are rows of a target table. `animator.colorOverrides` keeps every node's colors of one length in one `createTargetTable`, so a frame of many nodes changing color fills them in one pass, and a painter's `resolve` copies a row where it read a target. With 10,000 nodes of four anchors tweening, a frame and its resolves took 825 ns a node and takes 374 (`node tests/perf/target-reads/run.mjs colors 10000`, plain Node on one machine).
  
  `createTargetTable` takes two callbacks: `set(row)`, called after a row is committed, and `show()`, called once a frame after the animator fills `shown`.
  
  Two things behave differently. A target from `colorOverrides.target` that was released or cleared while resting now throws when it is read or committed, where it used to come back into the registry; ask the registry again, as its docs already said to. The same holds for `table.target(row)` after `table.remove(row)`, which used to write into whichever row took the index next.
- 98ec291: Adds API: `useWeightTool({ scene, rig })`, a tool that paints bone weights on the canvas. It works on every path under the rig node and writes each one's `data.skin`. A click on a joint makes it the active one. A drag is a round brush: points under it follow the active joint more, the nearer the brush's center, and their other joints give way so each point still sums to 1. With Alt held they follow it less. A click away from any joint is one dab. Every point, curve handles included, shows as a dot colored by the active joint's share of it, with the skeleton drawn over them. A stroke is one undo entry. Its key is W; mount it with `tools={{ weight }}`, and hand it the same `createRigEditState()` as the bone tool so both act on one joint.
  
  `setWeights(skin, count, joint, weights)` and `brushWeights(coords, x, y, radius, current, mode)` are the pure edits behind it, in `@weasel-js/animator`.
  
  The rig in view is bound from the document, so a stroke bends the path when it ends, not while it is painted.
- Updated dependencies [a86d79f]
- Updated dependencies [1837952]
- Updated dependencies [126116b]
- Updated dependencies [b1f7521]
- Updated dependencies [18547a3]
- Updated dependencies [de319ce]
- Updated dependencies [3a92afc]
- Updated dependencies [3bacb3e]
- Updated dependencies [b260415]
- Updated dependencies [54174b6]
- Updated dependencies [4edad85]
- Updated dependencies [335f192]
- Updated dependencies [7b9de2d]
- Updated dependencies [ea54a64]
- Updated dependencies [955defa]
- Updated dependencies [27b827e]
- Updated dependencies [ee08fa5]
- Updated dependencies [54242f0]
- Updated dependencies [46fcc7e]
- Updated dependencies [a297730]
- Updated dependencies [1d34f51]
- Updated dependencies [80b29f6]
  - @weasel-js/geom@1.10.0
  - @weasel-js/paint@1.10.0
  - @weasel-js/react@1.10.0
  - @weasel-js/registry@1.10.0
