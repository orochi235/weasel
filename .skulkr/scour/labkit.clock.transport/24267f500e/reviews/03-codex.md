## Updating a held time mutates the clock used by the currently committed tree during render

- where: packages/labkit/src/clock/HeldClock.tsx:119 (HeldClock)
- scenario: Mount a held clock at 100 ms, then start a React transition to 200 ms whose descendants suspend. The memo runs before React commits, reuses the committed handle, and seeks it to 200 ms while the 100 ms tree remains visible. Committed consumers can observe the speculative time even if the transition is abandoned. The committed clock should stay at 100 ms until a new held time commits.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: render-phase mutation of a shared clock
- confidence: sure

## Held clocks ignore changes to the mix factory and history length

- where: packages/labkit/src/clock/HeldClock.tsx:96 (sameDeclaration)
- scenario: Render a held clock with a mix factory for animation A, then supply a different factory for animation B with the same duration, origin, loop, speed, seekability, step, start, and offered speeds. useDeclared retains the first spec, so useTrialMix still returns animation A, even if at changes later. Changing only keep also leaves the old history limit in force. The held clock should use the new mix and history declaration.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: declaration comparison omits mix and keep
- confidence: sure

## ClockFrames shows the previous pass at frames that begin a new pass

- where: packages/labkit/src/clock/HeldClock.tsx:160 (ClockFrames)
- scenario: Set duration to 1000, loop to 2, every to 250 and passes to "all", and render a child that displays clock.pass and clock.phase. The 1000 ms cell shows pass 0 at phase 1 because HeldClock seeks to the end side of the boundary. framesSweep defines that frame as the start of the second pass, so it should show pass 1 at phase 0. This can display the wrong state for animations that visibly reset at the start of a pass.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame sampling inherits standalone held-clock boundary semantics
- confidence: sure

## A held clock rerender can leave newly mounted frame listeners blank at the run's end

- where: packages/labkit/src/clock/HeldClock.tsx:122 (HeldClock)
- scenario: Mount a nonseekable held clock with duration 1000, step 100 and at 500, then change at to 1000 and mount a child whose drawing uses useClockFrame in that update. The reused clock emits its last frame inside runTo during render, before the new child's effect subscribes. The final synthetic sync has already stopped the clock and cleared its change flag, so the post-commit sync emits nothing and the new child never draws. The child should receive the committed 1000 ms frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synthetic end sync consumes the change before subscribers mount
- confidence: sure

## A tiny positive step can lock up rendering a held clock

- where: packages/labkit/src/clock/runTo.ts:19 (runTo)
- scenario: Hold a nonseekable clock at 1000 ms with step 1e-20, for example from a mis-scaled numeric setting. The estimated counter is about 1e23, and decrementing it by one does nothing in floating-point arithmetic. The synthetic timestamp also eventually stops advancing, so neither loop exit can be reached. An impractically small step should be rejected or the operation should stop with an error.
- evidence: read
- severity: low
- fix:
- size: function
- cause: floating-point countdown can stop decreasing
- confidence: sure

## A shared transport can discard another transport's speed or direction change

- where: packages/labkit/src/clock/transportControl.ts:65 (transportControl)
- scenario: Render two useTransportControl consumers for one playing clock at 1x forward. In the same event, call setSpeed(2) on the first and setBackward(true) on the second before React renders either consumer again. The second control combines its new direction with its captured 1x speed, so the clock plays at -1 instead of -2. Both actions should compose against the clock's shared transport settings.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTransportControl.ts, packages/labkit/src/clock/TrialTransport.tsx
- size: function
- cause: independent mutable copies of shared transport settings
- confidence: sure

## Paused-to-playing rate ramps make the transport offer Play while the clock is starting

- where: packages/labkit/src/clock/transportControl.ts:64 (transportControl)
- scenario: On a paused trial clock call clock.ramp(1, 500), then press Space before its rate becomes positive. The clock has scheduled motion and is no longer inert, but the transport sees rate 0, offers Play, and its toggle replaces the ramp with immediate playback. The transport should offer Pause and cancel the scheduled motion.
- evidence: read
- severity: low
- fix:
- size: line
- cause: playback state ignores active ramps at zero rate
- confidence: sure

## Autoreplay can overwrite a manual change made just before the timer fires

- where: packages/labkit/src/clock/TrialTransport.tsx:51 (TrialTransport)
- scenario: A finished run has a replay due. Before the timer fires, the user changes speed from a second transport, which synchronously marks the shared hold touched while leaving the clock paused at its end. If the timer callback runs before this transport's passive effect cleanup, it reads the updated hold but starts playback anyway. It should leave the worked clock paused.
- evidence: read
- severity: low
- fix:
- size: line
- cause: timer callback omits the current touched check
- confidence: sure

## Replay can restart a seekable mix partway through its run

- where: packages/labkit/src/clock/transportControl.ts:88 (transportControl)
- scenario: Play a 10-second mix with a 1-second history limit from 0 to the end, until its history horizon is later than 0, then click Play. The reset seeks toward 0 through the existing transport and lands at its history horizon. The run is now short of its end, so play resumes from the horizon and skips the beginning instead of starting another full run. The same happens with automatic replay.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts
- size: design
- cause: replay resets through a history-limited seek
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

<!-- done: 9 findings, files read: 9 -->
