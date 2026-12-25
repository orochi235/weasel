## A clock with a mix played backward to the edge of its kept history stops without telling its subscribers
- where: packages/clock/src/sync.ts:57 (advance)
- scenario: `createClock({ rate: 1, keep: 1000, mix })`, played to 5000, then `clock.rate = -1`. At about 4000 the blits transport can go no further back and sets its own rate to 0. `endPassed` answers NaN (the transport's `time` is held at the history floor, above 0), `stopAtEnd` answers false (elapsed is not 0), and no ramp was running, so `advance` returns false and `hub.subs` never fires. `clock.rate` has gone from -1 to 0, but a transport bar subscribed to the clock still shows it playing. `Clock.subscribe` promises a call on a rate change, and a stop at 0 or at the span does notify.
- evidence: read
- severity: medium
- size: line
- cause: a rate the transport changes itself during a counted sync is not detected
- confidence: sure

## `restart()` on a clock declared to play backward from its end sends it to 0, where it stops at once
- where: packages/clock/src/clock.ts:317 (restart)
- scenario: `createClock({ duration: 1000, start: 'end', rate: -1 })` plays 1000 → 0 and stops. `restart()` computes `at = 1000 >= run.span`, so it starts over at 0 with the opening rate -1; the next counted sync crosses 0, and the clock stops there again with nothing played. It should start from its end, as `reset()` does. "From 0" is right only for an opening rate that is not negative.
- evidence: read
- severity: medium
- size: line
- cause: restart ignores the direction of the opening rate
- confidence: sure

## The default history of a clock with a mix stays the length of the opening run after the run grows
- where: packages/clock/src/clock.ts:73 (keepFor, used once by createClock's openTransport)
- scenario: `createClock({ duration: 3000, rate: 1, mix })`, then `clock.duration = 10_000` (or `declare`, `override`, or `loop = 3`) as content loads. Play to 10 000 and `clock.seek(0)`: the clock lands near 7000, because the transport still keeps 3000 ms. `ClockSpec.keep` documents the default as "the run's length when it ends", so the whole run should be reachable. `refit` only acts when the run shrinks below the horizon. A clock opened directly at 10 000 seeks to 0.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/run.ts
- size: design
- cause: default `keep` resolved once at open, not when the span changes
- confidence: sure

## Any `declare` or `override` on a non-seekable clock drops the pass end it stands at
- where: packages/clock/src/run.ts:148 (applyRun)
- scenario: `h = createClock({ duration: 400, loop: true, seekable: false, step: 16 })`, `h.runTo(400, { line: 'end' })`: pass 0, phase 1. Then `h.declare` with the same duration, loop and origin (only `speed` changed, or nothing at all). The non-seekable branch sets `run.edge = false` unconditionally, so the clock now reads pass 1, phase 0, though it never moved. `runTo`'s `line` promises the end "until the clock next moves"; a seekable clock keeps it through the same `declare`, and the `loop` setter keeps it on a non-seekable one.
- evidence: read
- severity: medium
- size: line
- cause: edge cleared even when neither elapsed nor duration changed
- confidence: sure

## A recorded endless `duration` or `loop: Infinity` is lost when the position goes through JSON
- where: packages/clock/src/clock.ts:43 (clockPosition)
- scenario: a clock declared `duration: 1000` is made endless (`clock.duration = Infinity` or an override) and stands at 5000. `clockPosition` writes `duration: Infinity`, which JSON stores as `null`. `createClock(spec, JSON.parse(...))` reads `at.duration ?? spec.duration`, reopens a 1000 ms run, and clamps the clock to 1000. The same happens to `loop: Infinity` set on a clock declared with a finite loop. The record already avoids this for `measured`, which is `null` for an endless run, and `createClock` does not consult it.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: function
- cause: non-finite number in a record meant to be stored
- confidence: likely

## `createClock` reopens an ended run at the start of the next pass when the declaration has gained passes
- where: packages/clock/src/clock.ts:246 (createClock)
- scenario: a clock declared `{ duration: 100, loop: 2 }` ends at 200; `clockPosition` records `elapsed: 200, pass: 1` and no `passEnd`, since the run had ended. The declaration is now `loop: 3`. `createClock(spec, at)` takes its edge from `passEnd` alone, so it stands at pass 2, phase 0 and shows the first frame of a pass never played. `holdPosition` with the same record on the same clock reads `pass` and stands at pass 1, phase 1, as does `declare` raising the loop on a live ended clock.
- evidence: read
- severity: low
- size: line
- cause: `at.pass` ignored when the edge is set on reopening
- confidence: sure

## `holdPosition` on an ended record that names no pass moves to the next pass when only the loop grows
- where: packages/clock/src/hold.ts:142 (split)
- scenario: `h = createClock({ duration: 1000 })`, `holdPosition(h, { elapsed: 1000 })`: ended, pass 0, phase 1. Then `h.clock.loop = 2`. `split` found the run ended and put it at the end of pass 0, but returned `end: at.passEnd === true`, which is false. With duration and origin unchanged, `elapsedOn` returns early with line `'start'`, so the hold seeks to pass 1, phase 0. If the duration changes too (to 500, say), the same source goes through `passPoint` and stands at pass 0's end.
- evidence: read
- severity: low
- size: line
- cause: `end` does not include the `ended` reading
- confidence: sure

## A clock resumed from an `onFrame` listener loses the next frame's time, where one resumed from a subscriber keeps it
- where: packages/clock/src/sync.ts:93 (syncTo)
- scenario: a 1000 ms clock at rate 1 ends in the sync at t=1000, and an `onFrame` listener calls `handle.reset()` to loop it. `run.slept` was set true before `frames.emit` and is not read again after it, so the sync at t=1016 only records the time and the clock stays at 0. The same `reset()` from a `subscribe` listener in the same sync is followed by `run.slept = isInert(run)`, and t=1016 moves it to 16. Each lap restarted from `onFrame` therefore runs a frame long.
- evidence: read
- severity: low
- size: line
- cause: sleep flag refreshed after subscribers but not after frame listeners
- confidence: sure

## Clocks shown in a visible popout stop while the opener's document is hidden
- where: packages/clock/src/useClockLoop.ts:145 (useClockLoop)
- scenario: a registry's clock names a target in a popout window, and the user switches tabs in the opener's window while the popout stays on screen. The loop calls `useVisibleRaf` with no `target`, so its gate and its frame clock are the opener document's, and every clock stops, the one in plain view included. This file already judges each target by its own window's viewport, and `useVisibleRaf` follows a popout's document for a loop that names an element there.
- evidence: read
- severity: low
- size: design
- cause: one loop gated on the ambient document for targets in several documents
- confidence: likely

## `Reading` accepts a `hold` with a rate of 0, which never lets go or answers NaN
- where: packages/clock/src/reading.ts:36 (holdEndOf)
- scenario: a caller pauses a held reading with `{ ...r, rate: 0 }`, where `r` is `{ value: 29.5, at, rate: 0.001, hold: 30 }`. `readingAt` takes the `Math.min` branch and drops the shown count from 30 to 29.5, though `hold` exists so a count never runs backward; `holdEndOf` divides by 0 and answers `Infinity`, or NaN when `hold` equals `value`. `hold` has meaning only on a moving reading, so the type should be two variants, with `hold` refused where nothing moves.
- evidence: read
- severity: low
- size: design
- cause: `hold` and a zero rate can be combined in one type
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
