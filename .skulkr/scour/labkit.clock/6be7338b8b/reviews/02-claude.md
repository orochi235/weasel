## HeldClock at a non-finite `at` on a non-seekable clock with `step` hangs in runTo
- where: packages/labkit/src/clock/runTo.ts:14 (runTo)
- scenario: `<HeldClock spec={{ duration: 1000, seekable: false, step: 16 }} at={Infinity}>` → `Math.ceil((Infinity - 0) / 16) + 1` is `Infinity`, so the loop bound never runs out; the clock clamps `elapsed` at its run's end, so `elapsed >= at` never holds and the rate stays 1, and `now += step` keeps going: the render hangs. A seekable clock with an endless run throws a RangeError on `seek(Infinity)` instead, and a finite run clamps. runTo should clamp `at` to the run's span, or stop once a sync no longer moves `elapsed`.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/runTo.ts
- size: line
- cause: loop bound derived from an unclamped target
- confidence: likely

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

<!-- done: 1 findings, files read: 15 -->
