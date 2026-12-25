## A mix clock playing backward that runs out of history stops without telling its subscribers
- where: packages/clock/src/sync.ts:63 (advance)
- scenario: `createClock({ duration: 10_000, rate: 1, keep: 1000, mix })` is played to 1500, then `clock.rate = -1`. When it reaches the earliest time kept (about 500), the blits transport replaces its drive with rate 0. `clock.rate` now reads 0 and the clock goes inert, but `clock.subscribe` listeners hear nothing, so a transport button still shows it playing. The same happens at 0 for a mix clock standing at 0 when its rate is set negative: it is stopped to rate 0 unannounced, where a clock with no mix notifies. `subscribe` is documented as called on a rate change and when the run ends.
- evidence: read. `endPassed` gets a time already clamped to the history floor from `t.time()`, so it answers NaN. After `t.sync`, `stopAtEnd` needs `elapsed <= 0` with a rate or movement below 0, and `wasRamping` is false, so `advance` returns false although `run.t.rate` went from -1 to 0 (`driven` in blits' `transport/drive.js`).
- severity: medium
- size: function
- cause: a stop made by the transport itself is not counted as a rate change
- confidence: sure

## A mix's default history keeps the opening run's length, so a run made longer cannot be seeked back over
- where: packages/clock/src/clock.ts:80 (keepFor; used at :184 and only again by `remake`)
- scenario: `createClock({ duration: 3000, rate: 1, mix })` with no `keep`, then `clock.duration = 10_000` (or a `declare`/`override`/`loop` write that lengthens the run) as its content grows. Played to 9000 and then `clock.seek(0)`, it lands at about 6000. `ClockSpec.keep` says the default is "the run's length when it ends", which would let the whole 10 s run be scrubbed. Likewise a clock opened endless (one minute kept) and then declared a five-minute run seeks back only a minute.
- evidence: read. `history.ms` is fixed when the transport is made; `refit` only remakes it when the horizon lies past the new span, and nothing widens it when the span grows. The `grew` cases in `clockMix.test.ts` show the short history, though they only test shrinking afterward.
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/run.ts, packages/clock/src/types.ts
- size: design
- cause: default history length computed once from the opening span
- confidence: sure

## `restart()` on a clock that opens at its end and plays backward puts it at 0, where it stops at once
- where: packages/clock/src/clock.ts:297 (restart)
- scenario: `createClock({ duration: 1000, start: 'end', rate: -1 })` plays from 1000 down to 0 and stops. `handle.restart()`, which "plays a run that is over again", seeks to 0 with the opening rate -1, and the next counted sync stops it at 0. The run never replays; it should start over from its end, as `reset()` does.
- evidence: read. `at >= run.span ? 0 : at` never looks at the sign of `openRate`; `startOver(0)` sets rate -1, and `endPassed` returns 0 on the next counted frame.
- severity: medium
- size: line
- cause: restart assumes a forward opening rate
- confidence: sure

## A clock that is not seekable loses the pass end it stands at on a redeclaration that does not move it
- where: packages/clock/src/run.ts:148 (applyRun)
- scenario: `createClock({ duration: 400, loop: true, seekable: false, step: 30 })`, then `runTo(400, { line: 'end' })`: pass 0, phase 1. `declare` with the identical spec (or an `override` of the same duration) leaves `elapsed` at 400 but the clock now reads pass 1, phase 0, so the content jumps from its last frame to its first. `RunToOptions.line` promises the `'end'` stands "until the clock next moves". A seekable clock keeps it. The `loop` setter differs in the same way: `loop = true` on an ended one-pass clock reads pass 0, phase 1 if seekable, and pass 1, phase 0 if not.
- evidence: read. The branch for clocks that are not seekable sets `run.edge = false` unconditionally, though elapsed and duration are unchanged; the `loop` setter in clock.ts never sets `edge` for them.
- severity: medium
- fix: packages/clock/src/run.ts, packages/clock/src/clock.ts
- size: function
- cause: pass-end flag cleared (or not set) without the clock moving
- confidence: sure

## `registry.targets` ignores a registration of the same clock shadowed under its id, so a visible clock is gated
- where: packages/clock/src/registry.ts:43 (targets)
- scenario: one handle is registered twice under one id by two views showing it, `register('t1', h, () => a)` then `register('t1', h, () => b)`. `targets(h)` lists only `b`. With `b` scrolled out of view and `a` on screen, `useClockLoop` freezes the clock although `a` still shows it. If the first registration named no target, the clock is gated too, though `targets` is documented as empty "when any registration named none". Under two different ids both cases work.
- evidence: read. The loop walks `entries.entries()` and reads only the live `value`, never `shadowed`, while the interface says "one per registration" and the README says "every registration of it".
- severity: low
- size: function
- cause: shadowed registrants of the same handle not counted
- confidence: sure

## An endless run's position does not survive JSON, so it reopens at the declared finite duration
- where: packages/clock/src/clock.ts:167 (createClock; written by clockPosition at :42)
- scenario: a clock declared `duration: 1000` is made endless (`clock.duration = Infinity`) and played to 5000. `clockPosition` records `duration: Infinity, measured: null`. Stored as JSON, `duration` becomes `null`, and `createClock(spec, at)` takes `at.duration ?? spec.duration`, reopening a 1000 ms run ended at 1000 instead of an endless one at 5000. `measured: null` in the same record still says the run was endless, and `holdPosition` reads it correctly, so the two readers of one record disagree.
- evidence: read. `measured` was given a `null` for endless, but `duration` (and a `loop` of `Infinity`) are written as a raw `Infinity`, and `createClock` never reads `measured`.
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: design
- cause: Infinity stored in a record meant to be persisted
- confidence: likely

## Clocks shown only in a popout stop when the opener's tab is hidden
- where: packages/clock/src/useClockLoop.ts:145 (useClockLoop)
- scenario: a registry's playing clock has its only target in a popout window. The opener's tab goes to the background or its window is minimized while the popout stays on screen. The one loop is gated on the opener's `document.hidden` and uses its frames, so the visible clock freezes. The README says a clock is gated only when none of its targets is in view, and the hook makes per-document observers so that popout targets are judged by their own window.
- evidence: read. `useVisibleRaf` is called with no `target`, so `documentFor` falls back to the ambient document for both the visibility gate and the frame source.
- severity: low
- size: design
- cause: the loop's frame source and gate ignore the documents its targets are in
- confidence: likely

## Reversing a paused clock's rate notifies and wakes for no change
- where: packages/clock/src/clock.ts:116 (rate setter)
- scenario: on a paused clock, `clock.rate = -clock.rate` writes `-0`. `Object.is(-0, 0)` is false, so subscribers are notified, the frame loop is woken for a frame, and `clock.rate` then reads `-0`. A write that leaves the rate where it stands is meant to notify and wake nobody.
- evidence: read. `checkRate` has already refused NaN, so `===` would be enough.
- severity: low
- size: line
- cause: Object.is tells -0 from 0
- confidence: sure

## `Reading` accepts a `hold` on a reading that stands still, for which `holdEndOf` answers NaN or an infinity
- where: packages/clock/src/reading.ts:38 (holdEndOf; type at :6)
- scenario: `{ value: 10, at: 0, rate: 0, hold: 10 }` is a valid `Reading`, but `holdEndOf` returns `0 / 0`, NaN. With `hold: 12` it returns Infinity, while `readingAt` takes the countdown branch and shows 10, not the held 12, so the two functions disagree on whether anything is held.
- evidence: read. `nextReading` never makes such a reading, but the exported type allows one, including one decoded from a wire. The honest fix is a type where only a moving reading carries `hold`.
- severity: low
- size: design
- cause: `hold` allowed on a variant with no direction
- confidence: sure

## `ClockSpec` accepts `keep` and `keepEvery` without a `mix`, and ignores them
- where: packages/clock/src/types.ts:52 (ClockSpec)
- scenario: `createClock({ duration: 1000, keep: 500 })` compiles, and the clock seeks back over the whole run, silently dropping the limit asked for. Yet `keep: 0` there throws although the field is documented as ignored. The two fields mean something only beside `mix`.
- evidence: read. `openTransport` passes history only when `spec.mix` is set, while `createClock` and `openTransport` validate both fields either way. A union in which `keep`/`keepEvery` are `never` without `mix` would refuse it.
- severity: low
- fix: packages/clock/src/types.ts, packages/clock/src/clock.ts
- size: design
- cause: fields one variant accepts and ignores
- confidence: sure

## Files read

packages/clock/src/clock.ts
packages/clock/src/hold.ts
packages/clock/src/index.ts
packages/clock/src/pbt.fixture.ts
packages/clock/src/place.ts
packages/clock/src/react.ts
packages/clock/src/reading.ts
packages/clock/src/registry.ts
packages/clock/src/run.ts
packages/clock/src/speeds.ts
packages/clock/src/sync.ts
packages/clock/src/types.ts
packages/clock/src/useClockLoop.ts
packages/clock/src/validate.ts

<!-- done: 10 findings, files read: 14 -->
