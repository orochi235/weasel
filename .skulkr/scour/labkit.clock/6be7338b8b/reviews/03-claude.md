# Findings: labkit.clock

## A HeldClock held at the time its clock opens never fires a frame, so `useClockFrame` inside it never runs
- where: packages/labkit/src/clock/HeldClock.tsx:24 (holdAt), :73 (HeldClock effect)
- scenario: `<ClockFrames spec={{ duration: 2000 }} every={250}>` whose child draws through `useClockFrame` (an imperative renderer, a ref-written readout). The first frame is `at = 0`. `holdAt` creates the clock with `rate: 0` (`run.changed` false), and `clock.seek(0)` returns early because nothing moved (`clock.ts:275`), so `change()` never runs. HeldClock's effect then calls `clock.sync(performance.now())`. This is the first sync (`run.last` is NaN), so nothing advances, `elapsed` is unchanged, and `wasChanged` is false. `syncTo` therefore never emits `hub.frames` (`clock.ts:196`). The child's frame listener is never called, and that frame stays blank. Every other `at` goes through `change()` on seek and does draw. The same happens for any `at` equal to the spec's `start`, and for a non-seekable clock without a `step`. The fix is to make HeldClock's first sync always emit a frame, for example by marking the clock changed (or emitting a frame) once the clock is held.
- evidence: read (traced createClock → seek → syncTo in packages/clock/src/clock.ts)
- severity: medium
- fix: packages/labkit/src/clock/HeldClock.tsx (possibly packages/clock/src/clock.ts for a way to force one frame)
- size: line
- cause: a frame is emitted only on change, and holding at the opening time is no change
- confidence: sure

## Play does nothing for an endless looping clock played backward to its start
- where: packages/labkit/src/clock/transportControl.ts:46 (playedOut), :78 (play)
- scenario: a seekable clock with `duration: 2000, loop: true` (an ordinary looping animation). The user presses R (backward) and plays it back to `elapsed` 0, or presses R and Play while it sits at its start. `syncTo` stops a backward clock at 0 and sets its rate to 0 (`clock.ts:184`). Play then calls `playedOut(clock, true)`, which for a backward seekable clock requires `Number.isFinite(spanOf(clock))`. The span is Infinity, so it falls through to `clock.ended`, which is also false for an endless run. Nothing is sought, `rate` is set to `-speed`, and the next sync stops the clock at 0 again. The Play button flips on and straight back off, and `TrialTransport`'s `replay` never fires because `out` stays false. Play should start the clock over from somewhere it can run backward from, such as the end of the current or first pass (`seek(duration, 'end')`).
- evidence: read (traced transportControl.play → clock.rate → syncTo)
- severity: medium
- fix: packages/labkit/src/clock/transportControl.ts
- size: function
- cause: playedOut requires a finite span for backward runs
- confidence: sure

## Files read
packages/labkit/src/clock/ClockFrames.stories.less
packages/labkit/src/clock/ClockFrames.stories.tsx
packages/labkit/src/clock/HeldClock.tsx
packages/labkit/src/clock/TrialTransport.tsx
packages/labkit/src/clock/contexts.ts
packages/labkit/src/clock/hooks.ts
packages/labkit/src/clock/index.ts
packages/labkit/src/clock/runTo.ts
packages/labkit/src/clock/transportControl.ts
packages/labkit/src/clock/transportHold.ts
packages/labkit/src/clock/trialClock.ts
packages/labkit/src/clock/useLabClocks.ts
packages/labkit/src/clock/useTransportControl.ts
packages/labkit/src/clock/useTransportKeys.ts
packages/labkit/src/clock/useTrialClockSetup.ts

<!-- done: 2 findings, files read: 15 -->
