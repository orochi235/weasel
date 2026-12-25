# Findings: clock

## A clock with a mix playing backward stops where its history ends without telling subscribers
- where: packages/clock/src/sync.ts:61 (advance)
- scenario: `createClock({ duration: 2000, rate: 1, keep: 500, mix })`, synced from 0 to 1500, then `clock.rate = -1` and synced on. At about 1000 the transport reaches its history floor and sets its own rate to 0. `endPassed` answers NaN (the floor is above 0), `stopAtEnd` answers false (elapsed is not at 0 or the span) and no ramp was under way, so `advance` returns false. `clock.rate` has gone from -1 to 0 and `clock.subscribe` never fires, so a transport bound to it still shows it playing. `Clock.subscribe` promises a call on a rate change, and a stop at 0 or at the span does notify.
- evidence: read
- severity: medium
- size: function
- cause: only a run end or a settled ramp counts as something to notify; a rate the transport changed itself does not
- confidence: sure

## The default `keep` stays at the length the run had when it opened, so a run that grows cannot be seeked back over
- where: packages/clock/src/clock.ts:75 (keepFor), used only by `createClock` and `remake`
- scenario: `createClock({ duration: 1000, rate: 1, mix })`, then `clock.duration = 10_000` (the documented "run whose length follows its content"; `declare`, `override` and a `loop` write do the same). Played to 10 000, `clock.seek(0)` lands near 9000, because the transport still keeps 1000 ms. `ClockSpec.keep` says the default is "the run's length when it ends", and a clock opened at 10 000 seeks back to 0. A one-pass run toggled to an endless loop likewise keeps one pass, not the two documented.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/run.ts, packages/clock/src/clockMix.test.ts
- size: design
- cause: history length resolved once at open and never raised when the span grows
- confidence: sure

## `restart()` on a clock that opens at its end and plays backward puts it at 0, where it stops at once
- where: packages/clock/src/clock.ts:316 (restart)
- scenario: `createClock({ duration: 1000, start: 'end', rate: -1 })` plays from 1000 down to 0 and stops. `handle.restart()`, documented as "Plays a run that is over again", finds `opening() >= run.span`, starts over at 0 and restores the opening rate of -1. The next counted sync stops it at 0 with rate 0, so nothing plays. It should start from the end, where `reset()` puts it. labkit's Play already replays a backward run from its end.
- evidence: read
- severity: medium
- size: line
- cause: the move to 0 ignores the sign of the opening rate
- confidence: sure

## A redeclaration drops the `'end'` line of a clock that is not seekable, moving it to the next pass
- where: packages/clock/src/run.ts:147 (applyRun)
- scenario: `createClock({ duration: 1000, loop: 3, seekable: false, step: 16 })`, then `runTo(1000, { line: 'end' })`: pass 0, phase 1. `declare` with the same spec (any config edit redeclares), or a change of `origin` alone, takes the non-seekable branch and sets `run.edge = false`. `elapsed` is still 1000, but the clock now reads pass 1, phase 0, and shows the start of the next pass. `RunToOptions.line` says it stands at the end "until the clock next moves", and it has not moved. The `loop` setter keeps the edge on the same clock, and a seekable clock keeps it through `declare`.
- evidence: read
- severity: medium
- size: line
- cause: edge cleared whether or not elapsed or the pass length changed
- confidence: sure

## A position recorded on a run made endless loses that through JSON and reopens cut to the declared run
- where: packages/clock/src/clock.ts:41 (clockPosition), read back at packages/clock/src/clock.ts:201 (createClock)
- scenario: a clock declared `duration: 1000` is set to `clock.duration = Infinity` and plays to 5000. `clockPosition` gives `duration: Infinity, measured: null`. Stored as JSON, as a lab's records are, `duration` becomes `null`. `createClock(spec, at)` reads `at.duration ?? spec.duration` as 1000, so the clock opens at 1000, ended, instead of at 5000 on an endless run. The record's own `measured: null` still says the run never ended, and `holdPosition` reads it correctly, so the two readers disagree. `loop: Infinity` set at runtime is lost the same way.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts, packages/clock/src/hold.ts
- size: function
- cause: Infinity used in a record field where `measured` uses null for the same fact
- confidence: sure

## A rate set from `onFrame` on the frame a clock stops loses the next frame's time, where one set from `subscribe` does not
- where: packages/clock/src/sync.ts:95 (syncTo)
- scenario: a clock reaches its end at sync 1000 and an `onFrame` listener sets `clock.rate = -1` to bounce it. `run.slept` was computed as true before `frames.emit` and is not computed again after, so the sync at 1016 only records the time and the clock stands still for that frame. The same write from a `subscribe` listener in the same sync is followed by `run.slept = isInert(run)`, and moves 16 ms at 1016. A clock bounced from `onFrame` drops a frame at every turn.
- evidence: read
- severity: low
- size: line
- cause: `slept` recomputed after `subs.emit` but not after `frames.emit`
- confidence: sure

## `reset()` throws for a clock with `start: Infinity` once it is redeclared endless
- where: packages/clock/src/clock.ts:256 (opening) and packages/clock/src/clock.ts:324 (declare)
- scenario: `createClock({ duration: 1000, start: Infinity })` opens at 1000, since `start` is clamped to the run. `handle.declare({})` is accepted and makes the declared run endless. `handle.reset()` then computes `min(Infinity, Infinity)` and seeks the transport to `Infinity`, which throws a `RangeError` out of Reset. `declare` refuses exactly this change for `start: 'end'`, but not for a numeric start with no finite place in the new run.
- evidence: read
- severity: low
- size: line
- cause: `declare` guards only the `'end'` spelling of an unbounded start
- confidence: sure

## A held `Reading` whose rate is 0 drops its hold, and `holdEndOf` answers Infinity or NaN for it
- where: packages/clock/src/reading.ts:32 (readingAt) and packages/clock/src/reading.ts:37 (holdEndOf)
- scenario: `nextReading` returns `{ value: 29.5, at, rate: 1/1000, hold: 30 }` and the holder pauses it with `{ ...r, rate: 0 }`, which `Reading` accepts. `hold` is documented as shown "until its own line passes it", and a still line never does, yet `readingAt` takes the `Math.min` branch and shows 29.5, a step backward from 30. `holdEndOf` gives `0.5 / 0`, Infinity, for a hold `readingAt` is not showing, and NaN where `hold === value`.
- evidence: read
- severity: low
- fix: packages/clock/src/reading.ts, or a `Reading` type that allows `hold` only on a moving reading
- size: design
- cause: rate 0 falls into the counting-down branch; the type allows a hold on a still reading
- confidence: sure

## Clocks shown in a visible popout stop while the opener's document is hidden
- where: packages/clock/src/useClockLoop.ts:148 (useClockLoop)
- scenario: a clock is registered with a target inside a popout window, and the user switches the opener to another tab while the popout stays on screen. The loop passes `useVisibleRaf` no `target`, so its gate and frame clock both come from the opener's document, and the popout's clock freezes though its element is in view. The same file makes an intersection observer per document so that "a target in a popout is judged against the popout's viewport", and the README lists only three conditions for gating a clock, none of them this one.
- evidence: read
- severity: low
- fix: packages/clock/src/useClockLoop.ts, packages/react/src/useVisibleRaf.ts
- size: design
- cause: one loop gated on the ambient document for targets that span several
- confidence: likely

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

<!-- done: 9 findings, files read: 14 -->
