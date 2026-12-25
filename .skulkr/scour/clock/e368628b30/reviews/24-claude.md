## A clock with a mix that plays backward to the earliest time its history keeps stops without telling its subscribers
- where: packages/clock/src/sync.ts:57 (advance)
- scenario: `createClock({ duration: 10_000, rate: 1, keep: 1000, mix })` played to 5000, then `clock.rate = -1`. At 4000 the transport reaches its history floor and sets its own rate to 0 (blits `driven`). `endPassed` returns NaN (the floor is above 0), `stopAtEnd` is false (elapsed is not 0) and there was no ramp, so `advance` returns false: `clock.rate` goes from -1 to 0 and `clock.inert` becomes true, but no `subscribe` listener is called. `Clock.subscribe` promises a call on a rate change, so a transport control keeps showing the clock as playing. An endless looping clock with a mix reaches this at the default `keep` (two passes). The same stop under a ramp does notify, since the ramp's vanishing is checked.
- evidence: read
- severity: medium
- size: function
- cause: a rate the transport zeroes at its history floor is not counted as a change
- confidence: sure

## `restart()` on a clock that plays backward from its end puts it at 0, where it is over at once
- where: packages/clock/src/clock.ts:316 (restart)
- scenario: `createClock({ duration: 1000, start: 'end', rate: -1 })` plays from 1000 down to 0 and stops. `handle.restart()` sees that the opening place is at the span and starts over at 0 with the opening rate -1. The next counted sync finds elapsed <= 0 with a negative rate and stops it, so nothing plays. `restart` is documented as "Plays a run that is over again"; for a negative opening rate it should open at the end, as `reset` does.- evidence: read
- severity: medium
- size: line
- cause: the end-of-run test assumes a forward opening rate
- confidence: sure

## A mix's default history stays sized for the opening run after the run grows, so a seek back cannot reach its start
- where: packages/clock/src/clock.ts:71 (keepFor), used once in createClock and again only in `remake`
- scenario: `createClock({ duration: 1000, rate: 1, mix })` with no `keep`, then `clock.duration = 10_000` (the documented use, "a run whose length follows its content"), or the same through `declare`, `override` or a loop raised from 1 to 5. Played to 9000, `clock.seek(0)` lands near 8000, because the transport still keeps 1000 ms. `ClockSpec.keep` documents the default as the run's length when it ends, and a clock declared at 10_000 from the start does seek to 0. Playing backward stops at the same place. `refit` handles only a run that shrinks below the horizon.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/run.ts
- size: design
- cause: default `keep` computed once from the opening span
- confidence: sure

## `override` that gives only an origin throws away a duration written to the clock
- where: packages/clock/src/run.ts:124 (applyRun)
- scenario: `h = createClock({ duration: 1000 }); h.clock.duration = 5000; h.clock.seek(3000); h.override({ origin: 100 })`. The override names no duration, yet `override?.duration ?? declared.duration` takes the declared 1000, so the run shrinks from 5000 to 1000 and the playhead is clamped to 1000. `override(null)` does the same to a duration written since. The other runtime write, `clock.loop`, is deliberately kept (`loop: run.loop`), so the two runtime settings are answered differently. A run reopened at a recorded `duration` loses it the same way at its first origin-only override.
- evidence: read
- severity: medium
- fix: packages/clock/src/run.ts, packages/clock/src/clock.ts
- size: function
- cause: a runtime duration write is not tracked apart from the declaration
- confidence: likely

## Pausing a clock whose mix was read as `inert` lets the clock run on for one more frame
- where: packages/clock/src/clock.ts:235 (the `rate` accessor createClock gives its Run)
- scenario: a clock with a mix plays at rate 1 with nothing moving on the mix, and the host reads `mix.inert` (true), which marks the mix asleep. `clock.rate = 0` then goes to `Transport.ramp`, which defers a rate set while every mix sleeps (`dozedRamp`) until the end of the next sync. `clock.rate` reads 0 at once, but the next `clock.sync(t + 16)` counts, since the clock had not slept, and moves `elapsed` 16 ms at the old rate before the pause is taken up. A pause just short of the end can even end the run. A clock with no mix, or whose mix was not asked, stands still. A rate change from 1 to 4 is a frame late the same way, against "A write changes speed at once".
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts, packages/clock/src/sync.ts
- size: function
- cause: the transport's deferred rate for a sleeping mix is not accounted for
- confidence: likely

## A redeclaration that changes nothing moves a non-seekable clock standing at a pass's end into the next pass
- where: packages/clock/src/run.ts:147 (applyRun)
- scenario: `h = createClock({ duration: 1000, loop: true, seekable: false, step: 16 }); h.runTo(1000, { line: 'end' })` stands at pass 0, phase 1. `h.declare({ duration: 1000, loop: true })`, or `h.override({ origin: 50 })`, takes the non-seekable branch, which keeps `elapsed` but sets `run.edge = false`, so the clock reads pass 1, phase 0 and its picture jumps from the end of the pass to its start. A seekable clock keeps its place through the same call (`placeIn`), and a `loop` write on the non-seekable one keeps `edge`.
- evidence: read
- severity: medium
- size: line
- cause: `edge` cleared unconditionally on the branch that keeps elapsed
- confidence: sure

## A recorded position loses an endless `duration` or `loop: Infinity` through JSON
- where: packages/clock/src/clock.ts:42 (clockPosition), read back at packages/clock/src/clock.ts:201 (createClock)
- scenario: a clock declared `{ duration: 1000 }` is made endless with `clock.duration = Infinity`, runs to 5000 and is recorded. `clockPosition` writes `duration: Infinity`, which JSON stores as `null`. On reload `at.duration ?? spec.duration` falls back to 1000, so the run reopens finite, clamped to 1000 and ended. The same record's `measured: null` says the run was endless, and `holdPosition` reads it that way, so the two readers of one record disagree. `loop: Infinity`, a valid count, becomes `null` and falls back to the declared loop likewise. `measured` is already `number | null` for this reason; `duration` and `loop` need a form that survives being stored.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts, packages/clock/src/hold.ts
- size: design
- cause: Infinity in a record meant to be serialized
- confidence: sure

## `declare` takes an endless run for a clock whose `start` is `Infinity`, and `reset` then throws
- where: packages/clock/src/clock.ts:329 (declare)
- scenario: `h = createClock({ duration: 1000, start: Infinity })` opens at 1000, since `start` is clamped to the run. `h.declare({})` makes the run endless and is accepted. `h.reset()` then computes an opening of `min(Infinity, Infinity)` and seeks the transport there, which throws a `RangeError` from inside blits. The equivalent `start: 'end'` is refused at `declare`, which keeps the last declaration; this one leaves a clock that can no longer be reset.
- evidence: read
- severity: low
- size: line
- cause: the no-end check covers only the `'end'` spelling
- confidence: sure

## `ClockRegistry.targets` misses a shadowed registration of the same clock, so a visible clock can be frozen
- where: packages/clock/src/registry.ts:41 (targets)
- scenario: two views register the same handle under one id, each with its own element. Only the newest registration is a live entry, and `targets` never looks at `shadowed`, so it returns just the second element. With the second view scrolled off and the first on screen, `useClockLoop` treats the clock as out of sight and stops it. Likewise, a first registration that names no target ("may be seen anywhere") no longer keeps the clock running once a second with an off-screen target is pushed over it. `targets` is documented as one per registration, and empty when any registration named none.
- evidence: read
- severity: low
- size: function
- cause: iterates live entries only
- confidence: likely

## `Reading` accepts a `hold` on a reading that stands still, for which `holdEndOf` answers NaN or an infinity
- where: packages/clock/src/reading.ts:35 (holdEndOf)
- scenario: `holdEndOf({ value: 5, at: 100, rate: 0, hold: 5 })` divides 0 by 0 and returns NaN; with `hold: 8` it returns Infinity, a hold that never lets go, while `readingAt` ignores that hold and shows 5. `nextReading` never makes such a reading, so the type should be two variants: a still reading without `hold`, and a moving one that may have it.
- evidence: read
- severity: low
- size: design
- cause: `hold` is meaningful only with a nonzero rate, and the type does not say so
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
