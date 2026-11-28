## A live trial clock ignores a changed `seekable`, `step`, `speeds` or `start` in its declaration; HeldClock treats the same change as a new clock
- where: packages/labkit/src/clock/useTrialClockSetup.ts:33 (shape), :140 (declare layout effect)
- scenario: an instrument declares `clock: (config) => ({ duration: 2000, seekable: config.scrubbable, speeds: config.speeds })`. Toggling `scrubbable` or editing `speeds` in the panel keeps `held` (live stays true), and `shape` (duration|origin|loop|speed) is unchanged, so neither `declare` runs nor a new clock opens. The trial keeps the old `seekable`/`speeds`/`step` until remount: the transport keeps its scrub bar on a clock now declared unseekable, or offers the old speed list. `HeldClock`'s `sameDeclaration` (HeldClock.tsx:41) counts `seekable`, `step`, `start` and `speeds` as a different clock, so the two places that decide whether a declaration still matches the clock answer differently.
- evidence: read (clock.ts: `seekable` and `speeds` are fixed at `createClock`; `declare` takes only duration, origin, loop and speed)
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts, packages/labkit/src/clock/HeldClock.tsx
- size: function
- cause: change detection covers only what `declare` can take up; fields that need a reopen are not compared at all
- confidence: likely

## A held clock that is not seekable and has no `step` warns once per frame and per re-render
- where: packages/labkit/src/clock/HeldClock.tsx:31 (holdAt)
- scenario: `<ClockFrames spec={{ duration: 2000, seekable: false }} every={100}>` makes 21 `HeldClock`s, and each `useMemo` call to `holdAt` logs the same `console.warn`. StrictMode doubles the memo, and any change to `at` or the declaration repeats it, so a dev console gets dozens of identical warnings for one misdeclaration.
- evidence: read
- severity: low
- size: line
- cause: warning raised per instance in a memoized factory, not once per declaration
- confidence: sure

## A held clock that is not seekable and opens past 0 stands at its opening, not at `at`, for every earlier frame
- where: packages/labkit/src/clock/runTo.ts:13 (runTo), packages/labkit/src/clock/HeldClock.tsx:30 (holdAt)
- scenario: `spec = { duration: 1000, seekable: false, step: 16, start: 500 }`. `framesSweep` yields elapsed 0, 100, … from 0, but the clock opens at 500, so `runTo` breaks at once (`elapsed >= at`) and frames 0–400 all show 500, with no warning. Each frame's label still says its own time.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/HeldClock.tsx
- size: function
- cause: frames swept from 0 while an unseekable clock cannot run backward from its `start`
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

<!-- done: 3 findings, files read: 15 -->
