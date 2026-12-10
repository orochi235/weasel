## Updating a held time mutates the clock of the currently committed tree during render
- where: packages/labkit/src/clock/HeldClock.tsx:119 (HeldClock)
- scenario: Render a held clock at 100 ms with a child subscribed through useTrialClock, then schedule an update to 600 ms that suspends below HeldClock. The keeper seeks the already published clock and synchronously notifies the committed child's subscription during the speculative render. The visible tree can observe 600 ms before the update commits, and abandoning the render leaves the clock there.
- evidence: read
- severity: medium
- size: design
- cause: render-time mutation of a published external store
- confidence: sure

## Held clocks ignore changes to the mix history limit
- where: packages/labkit/src/clock/HeldClock.tsx:96 (sameDeclaration)
- scenario: Render a held clock with a blits mix, advance it to 800 ms, then redeclare it with keep changed from 100 to 1000 and request 200 ms. The declaration comparison omits keep, so the previous clock and its shorter history are retained and the seek clamps to its old history horizon. A clock opened with the new declaration can show 200 ms.
- evidence: read
- severity: medium
- size: line
- cause: history limit omitted from declaration equality
- confidence: sure

## A mix can be added or removed without the held clock taking up the change
- where: packages/labkit/src/clock/HeldClock.tsx:96 (sameDeclaration)
- scenario: Switch an existing HeldClock from a plain declaration to one with a mix factory while keeping the timing fields the same. The old declaration is retained, the factory is never called, and useTrialMix still returns null. Toggling the mix off likewise leaves the old mix in use.
- evidence: read
- severity: medium
- size: line
- cause: mix presence omitted from declaration equality
- confidence: sure

## ClockFrames shows the previous pass at a frame on the next pass's start
- where: packages/labkit/src/clock/HeldClock.tsx:158 (ClockFrames)
- scenario: With duration 400, loop 2, passes="all" and every 100, the frame at 400 ms opens under HeldClock at pass 0, phase 1. The frame sweep and a running clock treat that interior boundary as pass 1, phase 0, so a sawtooth or an animation whose state resets each pass shows the wrong state.
- evidence: read
- severity: medium
- size: function
- cause: standalone held-time boundary policy applied to sampled running frames
- confidence: sure

## HeldClock displays different pass boundaries depending on seekability
- where: packages/labkit/src/clock/HeldClock.tsx:67 (place)
- scenario: Hold a 400 ms looping clock at 400 ms. A seekable clock is deliberately placed at pass 0, phase 1; a forward-only clock with step 100 runs to pass 1, phase 0. The latter shows the next pass's start even though the held-time boundary rule calls for the preceding pass's end.
- evidence: read
- severity: medium
- size: design
- cause: run-forward path cannot select the pass end
- confidence: sure

## HeldClock can show the next pass at a fractional-duration boundary
- where: packages/labkit/src/clock/HeldClock.tsx:51 (endsPass)
- scenario: Set duration to 1000 / 60, loop to true and at to three times that duration. The multiplication produces 50, but 50 modulo the stored duration is nonzero. HeldClock asks to seek to the start of pass 3 even though the time was computed as the end of pass 2.
- evidence: read
- severity: low
- size: function
- cause: modulo test for a floating-point pass boundary
- confidence: sure

## Effect replay can clear an imperative held frame without drawing it again
- where: packages/labkit/src/clock/HeldClock.tsx:122 (HeldClock)
- scenario: Mount a HeldClock under root StrictMode with a child that allocates a drawing layer in an effect, disposes it in cleanup and paints through useClockFrame. The first parent effect sync draws the frame, then StrictMode cleans up and recreates the layer. The second parent sync sees no change and makes no frame notification, leaving the new layer empty.
- evidence: read
- severity: medium
- size: function
- cause: frame dirtied during render only and consumed by the first effect setup
- confidence: sure

## Manual clock changes can lose to an already queued replay
- where: packages/labkit/src/clock/TrialTransport.tsx:51 (TrialTransport)
- scenario: As a replay timer becomes due, work the same clock through another transport or presentation command before React has flushed the passive cleanup. The timer reads the new hold but ignores its touched flag and calls Play anyway. For example, changing the speed while paused on the final frame cancels replay by contract but the queued callback can restart the clock.
- evidence: read
- severity: medium
- size: line
- cause: replay eligibility checked only when arming the timer
- confidence: sure

## A forward-only run opened at its end cannot be replayed
- where: packages/labkit/src/clock/transportControl.ts:83 (transportControl)
- scenario: A valid clock declared with duration 1000, seekable false and start 'end' is already played out. Press Play or let replay fire. Reset returns it to 1000 ms again, then Play sets a positive rate that stops at the same end on sync. The seekable path handles the equivalent declaration by restarting at 0.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts
- size: design
- cause: replay of forward-only clocks conflates restart with reset
- confidence: sure

## Two controls can overwrite each other's changes to the shared speed and direction
- where: packages/labkit/src/clock/transportControl.ts:65 (transportControl)
- scenario: In one React event, call setSpeed(2) on a paused clock through one useTransportControl result and setBackward(true) through a second result for the same clock. The second control still has the old speed of 1 in its local copy and writes it back with the new direction. Play subsequently uses -1 instead of -2.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTransportControl.ts, packages/labkit/src/clock/TrialTransport.tsx
- size: function
- cause: actions merge changes into a per-control snapshot
- confidence: sure

## An undersized step can make the run-forward loop hang
- where: packages/labkit/src/clock/runTo.ts:19 (runTo)
- scenario: A forward-only HeldClock at 1000 ms with a very small positive step such as 1e-15 passes runs(). The initial counter is around 1e18, where subtracting 1 leaves it unchanged. This synchronous loop has no effective bound, so an accidental near-zero step can freeze rendering instead of failing promptly.
- evidence: read
- severity: low
- size: function
- cause: unchecked step count beyond integer precision
- confidence: sure

## Running a still forward can replace its declared resume speed with 1x
- where: packages/labkit/src/clock/runTo.ts:16 (runTo)
- scenario: A lab holds a forward-only clock with step 16 and speed 2, and a component reads useTransportControl before the still runs to its requested time. The temporary rate of 1 updates the clock's shared transport hold. The final write to 0 leaves that hold at 1, so the control reads 1 and subsequently plays at 1 instead of the declared 2.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/transportHold.ts
- size: design
- cause: synthetic stepping exposes its temporary rate as a playback change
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
<!-- done: 12 findings, files read: 9 -->
