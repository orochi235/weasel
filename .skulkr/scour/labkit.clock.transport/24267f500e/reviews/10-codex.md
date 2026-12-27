## Held clocks keep an obsolete mix factory when the declaration changes
- where: packages/labkit/src/clock/HeldClock.tsx:152 (sameDeclaration)
- scenario: Render a HeldClock with a mix factory that closes over a color setting, then change that setting while keeping duration, step, and other clock options equal. Both factories count as the same declaration, so the held view continues probing the old mix even after changing the held time.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: mix factory presence is the only mix identity used for reuse
- confidence: sure

## Held view tracking accumulates weak references after views disappear
- where: packages/labkit/src/clock/heldMix.ts:48 (createReaders)
- scenario: Keep one ClockFrames source mounted and repeatedly change its frame spacing with a single subject already followed. New views each add a WeakRef, but subjects() only sweeps the set when another stepped subject needs a replay. Dead views leave WeakRef entries indefinitely in this ordinary sequence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pruning depends on replay for a new stepped subject
- confidence: sure

## A held view retains every subject it probes while its time stays fixed
- where: packages/labkit/src/clock/heldMix.ts:57 (createReaders.note)
- scenario: Keep a HeldClock at 500 ms while a subject picker changes which stepped subject its child probes. Each new subject forces a replay that also probes every previously selected subject. The set grows with each selection and all those subjects continue to be stepped even though the view shows only the current one.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: subject lifetime is inferred solely from changes to elapsed time
- confidence: sure

## Play can leave an unseekable clock running at an end it cannot leave
- where: packages/labkit/src/clock/transportControl.ts:100 (transportControl.play)
- scenario: Use duration 1000, seekable false, start 'end', and rate 1. Once the clock settles at the end, press Play. Restart puts it back at that same end and restores the opening rate of 1. The second playedOut check returns with that rate still set, so the transport reports Pause and schedules another sync even though there is nowhere to play.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the failed restart path leaves the opening rate applied
- confidence: sure

## Reverse playback can stall permanently at a mix's history boundary
- where: packages/labkit/src/clock/transportControl.ts:43 (playedOut)
- scenario: Play a 10-second mixed clock with keep set to 1000 ms to its end. Flip Reverse and play back until the mix stops at its retained history boundary. Elapsed is still above zero, so pressing Play again merely sets another negative rate against the same boundary. The clock never takes the restart path.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: design
- cause: reverse completion is tested against zero instead of the reachable start
- confidence: sure

## Reaching a saved position writes the same playhead multiple times
- where: packages/labkit/src/clock/recordPlayhead.ts:40 (recordPlayhead)
- scenario: Restore a paused clock at a saved time outside its current span, then increase the duration to reach the time. The hold seeks during the duration notification. restorePosition writes on that nested notification, and the recording subscriber writes again on the nested and original notifications. Trial recording replaces the trial record on each write, so this single move produces redundant store updates.
- evidence: read
- severity: low
- fix:
- size: function
- cause: both the restore completion and the regular subscriber write on the same transition
- confidence: sure

## A frame reader mounted after its HeldClock stays blank
- where: packages/labkit/src/clock/HeldClock.tsx:211 (HeldAt)
- scenario: Use the Drawn pattern from HeldClock.test.tsx, with drawing performed only in useClockFrame. Mount it conditionally under an already mounted HeldClock at 250 ms, for example when a panel opens. It subscribes after the only sync, and adding the child does not rerun the held effect. The panel stays at its initial undrawn state until the held time changes.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/hooks.ts
- size: function
- cause: held-frame delivery is tied to time changes rather than new subscriptions
- confidence: sure

## A rounded sweep sample can land on the wrong side of a pass boundary
- where: packages/labkit/src/clock/HeldClock.tsx:266 (ClockFrames)
- scenario: Walk all passes of a clock with duration 0.1 ms, loop 4, and every 0.1 ms. The sweep rounds the third step to 0.3 ms, which is less than the clock's third boundary at 3 × 0.1. The frame reads near the end of pass 2 instead of at the start of pass 3, even though ClockFrames asks for the start side.
- evidence: read
- severity: low
- fix: packages/ui-input/src/sweep.ts
- size: function
- cause: the sweep rounds timestamps independently of the clock's pass boundaries
- confidence: sure

## A clock replacement can reinterpret the saved time it still owes
- where: packages/labkit/src/clock/carriedPosition.ts:53 (carriedPosition)
- scenario: Save pass 1 at elapsed 1850 ms on a two-pass clock with 1000 ms passes. Reopen with 500 ms passes, then set the live duration to 600 ms while the position is still pending. Change the declared step to force a replacement. The carried record now has measured 1000 and duration 600. Restoration splits the saved elapsed using duration 600, classifies it as a pass end, and loses the saved 850 ms offset. Growing the replacement to 1000 ms then puts it at 2000 ms instead of 1850 ms.
- evidence: read
- severity: medium
- fix: packages/clock/src/hold.ts
- size: design
- cause: a live duration override shadows the source duration of a pending position
- confidence: sure

## A speed change can reverse a backward ramp that has just started
- where: packages/labkit/src/clock/transportControl.ts:75 (transportControl.going)
- scenario: On a seekable mixed clock paused halfway through a run with a forward transport hold, start a ramp from 0 to -1. Before its first frame, call the transport's setSpeed(2). The ramp counts as playing, but going() falls back to the forward hold while the instantaneous rate is zero. The command cancels the ramp and sets +2 instead of changing speed in the direction the clock is starting to move.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the ramp target's direction is ignored at zero instantaneous rate
- confidence: sure

## A projection can conceal the need to replay a stepped subject
- where: packages/labkit/src/clock/heldMix.ts:152 (heldMixRun.readingFor)
- scenario: Read subject A first so it is followed, then read subject B in the same held mix. Give B both a frame-stepped voice and a voice with a host-input weight on the same channel. The latter can yield a held doubt, which ranks above stepped in the projection's per-channel assessment. The exact-match check for stepped then skips replay, so B's frame-stepped voice is evaluated across the historical gap in one leap.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the highest per-channel doubt is treated as a complete list of reasons to replay
- confidence: likely

## Files read

packages/labkit/src/clock/ClockFrames.stories.less
packages/labkit/src/clock/ClockFrames.stories.tsx
packages/labkit/src/clock/HeldClock.tsx
packages/labkit/src/clock/TrialTransport.tsx
packages/labkit/src/clock/carriedPosition.ts
packages/labkit/src/clock/contexts.ts
packages/labkit/src/clock/heldMix.ts
packages/labkit/src/clock/hooks.ts
packages/labkit/src/clock/index.ts
packages/labkit/src/clock/recordPlayhead.ts
packages/labkit/src/clock/runTo.ts
packages/labkit/src/clock/transportControl.ts

<!-- done: 11 findings, files read: 12 -->
