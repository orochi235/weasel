## A suspended HeldClock update moves the clock in the still-visible tree
- where: packages/labkit/src/clock/HeldClock.tsx:119 (HeldClock)
- scenario: Mount a held clock at 100 ms, then start a transition to 600 ms whose child suspends. The old UI stays committed, but its existing handle has already been sought to 600 ms. Clock subscribers can observe that time immediately, and cancelling the transition does not undo the seek.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: render mutates the shared committed clock
- confidence: sure

## A changed mix declaration leaves the old mix in use
- where: packages/labkit/src/clock/HeldClock.tsx:96 (sameDeclaration)
- scenario: Render HeldClock with only a duration, then enable a mix by supplying a new spec with the same duration and a mix factory. The new factory is never called and useTrialMix still returns null. ClockFrames uses the same equality check before passing its spec down.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: declaration equality ignores the mix factory
- confidence: sure

## Changing the history window of a held mix leaves the old limit in effect
- where: packages/labkit/src/clock/HeldClock.tsx:96 (sameDeclaration)
- scenario: Hold a seekable mix at 500 ms with keep set to 100, then update the spec to keep Infinity and request 100 ms. The original transport is reused and its seek clamps against the old history horizon. The new spec should open a transport with enough history to reach 100 ms.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: declaration equality omits keep
- confidence: sure

## ClockFrames shows the preceding pass at intermediate loop boundaries
- where: packages/labkit/src/clock/HeldClock.tsx:160 (ClockFrames)
- scenario: Render a 400 ms clock with loop 2, every 200, and passes="all". The sweep includes 400 ms as the start of pass 1, but the held frame uses an end seek and reports pass 0 at phase 1. A child showing the pass or the in-pass playhead displays the wrong state at that frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the sweep's intermediate boundary is treated as an explicit hold at a pass end
- confidence: sure

## Frame listeners mounted after the initial hold miss the held frame
- where: packages/labkit/src/clock/HeldClock.tsx:122 (HeldClock)
- scenario: Mount a held clock around a Suspense boundary whose imperative drawing child initially suspends. The hold sync runs while the fallback is mounted. When the child resolves and subscribes through useClockFrame, its drawing remains blank until the held time changes, because the clock has no future sync to deliver its current frame.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/hooks.ts
- size: function
- cause: frame delivery assumes subscribers mount with the clock
- confidence: sure

## HeldClock misses pass boundaries for fractional durations
- where: packages/labkit/src/clock/HeldClock.tsx:51 (endsPass)
- scenario: Use a looping clock with duration 0.1 ms and hold it at 3 * duration. That time is the clock's third pass boundary, but the floating-point remainder is nonzero. HeldClock requests the start side of the boundary, which shows pass 3 instead of the end of pass 2.
- evidence: read
- severity: low
- fix:
- size: line
- cause: remainder test disagrees with the multiplied boundary
- confidence: sure

## A tiny positive frame step hangs a held render
- where: packages/labkit/src/clock/runTo.ts:19 (runTo)
- scenario: Hold a nonseekable clock at 1000 ms with step set to Number.MIN_VALUE, for example after a calculated step underflows. The step passes runs(), but the computed iteration count is Infinity and decrementing it leaves Infinity. The synchronous loop hangs instead of rejecting the step or stopping within a bounded number of frames.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded iteration count derived from an unchecked ratio
- confidence: sure

## A failed synthetic frame leaves a still clock playing
- where: packages/labkit/src/clock/runTo.ts:17 (runTo)
- scenario: Capture a still of a nonseekable clock whose useClockFrame drawing callback throws during a synthetic frame. The callback unwinds the clock sync while rate is 1. The clock stays active in the registry because the pause and rebase only run on the success path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: synthetic playback has no cleanup on exception
- confidence: sure

## Two controls can overwrite each other's pending speed and direction changes
- where: packages/labkit/src/clock/transportControl.ts:65 (transportControl)
- scenario: Read two useTransportControl instances for the same paused clock. In one event set speed to 2 through the first and reverse through the second before React renders again. The second writes the original speed back along with the new direction, so Play starts at -1 instead of -2.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTransportControl.ts, packages/labkit/src/clock/TrialTransport.tsx
- size: function
- cause: actions merge changes into a private copy of shared transport state
- confidence: sure

## A transport cannot pause a ramp that starts at zero
- where: packages/labkit/src/clock/transportControl.ts:64 (transportControl)
- scenario: On a paused clock call ramp(2, 1000), then press Space before the next sync. The clock is active with ramping true and rate still zero. The transport calls Play and replaces the ramp with an immediate speed change, while a transport toggle should pause it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: playback detection ignores a pending ramp
- confidence: sure

## Play appears to restart a nonseekable run that opens at its end
- where: packages/labkit/src/clock/transportControl.ts:83 (transportControl.play)
- scenario: Mount TrialTransport on a valid clock with duration 1000, seekable false and start set to 'end'. Play resets it to 1000, gives it a positive rate and briefly displays Pause, then the clock stops without moving. The transport should recognize that the reset cannot start playback and avoid entering the playing state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: restart assumes reset moves a nonseekable clock off its end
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

<!-- done: 11 findings, files read: 9 -->
