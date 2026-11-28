## A HeldClock at the time its clock opens at emits no frame, so `useClockFrame` inside it never draws
- where: packages/labkit/src/clock/HeldClock.tsx:24 (holdAt), :69 (HeldClock's sync effect)
- scenario: `<ClockFrames spec={{ duration: 2000 }} every={250}>` with a child that draws through `useClockFrame`. Frame t=0: `holdAt` calls `clock.seek(0)` on a clock that already stands at 0. `seek` returns early when nothing moved (packages/clock/src/clock.ts:275), so `run.changed` stays false. HeldClock's effect then calls `sync(performance.now())`, but `syncTo` emits a frame only when elapsed moved or `wasChanged` (clock.ts:196), so it emits none. The child's frame listener never fires and the first still stays blank. The same happens for any `at` equal to the spec's `start`, and for the non-seekable clock with no `step` (the path that only warns). What should happen: every held clock delivers one frame at `at`. Mark it changed, or call the listener directly once.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/HeldClock.tsx
- size: line
- cause: sync emits only on change; seek to the current time is a no-op
- confidence: sure

## Play does nothing on a looping clock played backward to 0
- where: packages/labkit/src/clock/transportControl.ts:46 (playedOut), :86 (play)
- scenario: a seekable clock with `duration: 1000, loop: true`, reversed with the transport's reverse switch, plays back to elapsed 0. `syncTo` stops it there with rate 0 (clock.ts:184). `playedOut` returns false because the span is infinite, so `play()` doesn't seek and just sets rate −speed. The next sync stops it at 0 again at once. Play, Space and `replay` all do nothing visible. The ruling in docs/unruled.md (2026-11-20, "start a played-out run over in the direction it plays") covers finite runs only. What should happen: seek to the end of the pass (or of the current pass) and play backward from there.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/transportControl.ts
- size: function
- cause: playedOut treats backward-at-0 as played out only for finite spans
- confidence: likely

## The transport shows the held speed, not the rate a playing clock actually runs at
- where: packages/labkit/src/clock/transportHold.ts:33 (clock.subscribe), packages/labkit/src/clock/TrialTransport.tsx:66 (`rate={control.speed}`)
- scenario: a clock is playing at rate 1 and the instrument's config redeclares `speed: 2`. `declare` updates `clock.speed` but leaves the rate alone (types.ts:126). The hold follows the declared speed (as ruled 2026-11-20), so the transport now reads "2x" while the clock still plays at 1x until the next pause and play. Code that sets `clock.rate` directly after the hold was made (e.g. `clock.rate = 2`) causes the same mismatch, since the hold never looks at the rate again. What should happen: while playing, the shown speed matches `|clock.rate|`, or the hold applies the new speed to a running clock.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/transportHold.ts, packages/labkit/src/clock/transportControl.ts
- size: function
- cause: hold speed and running rate are tracked separately and only synced on play/setSpeed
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
