## Reopening a clock can resume a ramp that the stored-position hold already canceled
- where: packages/labkit/src/clock/carriedPosition.ts:54 (carriedPosition)
- scenario: Save a clock at 800 ms partway through a positive rate ramp. Load it under a 500 ms declaration, which leaves the stored position pending and stops the ramp. Expand the declaration to 1000 ms while changing its step, so the clock reopens. The waiting record contributes its old ramp even though the live clock supplies rate 0. The replacement takes off on the old ramp. Expanding the duration on the existing clock releases the hold at 800 ms and leaves it paused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: waiting record supplies live motion fields
- confidence: sure

## A held mix retains dead view entries during repeated backward scrubs
- where: packages/labkit/src/clock/heldMix.ts:53 (createReaders)
- scenario: Keep one HeldClock with a stepped mix mounted and repeatedly scrub between 200 and 800 ms while probing the same subject. Each backward move opens a new held handle and adds a WeakRef to the shared run. These entries are pruned only when the run replays for a new stepped subject. The Set grows with each backward scrub even after garbage collection clears the old views.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dead reader entries are collected only on subject replay
- confidence: sure

## Reading new subjects at a fixed held time retains every previous subject
- where: packages/labkit/src/clock/heldMix.ts:58 (createReaders)
- scenario: Hold a stepped mix at 500 ms and preview one selected subject at a time. Changing selection while the held time stays at 500 adds each new subject to the same readers.now Set. Each replay follows all the previously selected subjects, rebuilding and retaining their stepped state even though the view only reads the current selection. The cache and the cost of a replay grow with the number of selections.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: reader lifetime is keyed only by elapsed time
- confidence: sure

## A newly mounted frame listener misses the current held frame
- where: packages/labkit/src/clock/HeldClock.tsx:211 (HeldAt)
- scenario: Mount a HeldClock at 500 ms with an imperative preview hidden by a toggle. After its initial sync, show a preview whose renderer is driven by useClockFrame, with the same spec and held time. The child subscribes, but the parent's sync effect does not run again. The preview receives no frame until the held time changes, even though the clock already stands at the time it should draw.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/hooks.ts
- size: design
- cause: held frame delivery is tied to placement instead of listener attachment
- confidence: sure

## Changing speed during a backward ramp from rest starts forward playback
- where: packages/labkit/src/clock/transportControl.ts:75 (transportControl)
- scenario: Pause at 500 ms with the transport's forward direction held. Call clock.ramp(-1, 500) and choose 2x before the first sync. The clock counts as playing, but its rate is still zero, so going() uses the held forward direction. setSpeed replaces the ramp with +2 and the clock moves forward. The speed change should preserve the ramp's backward direction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direction lookup ignores the target of a ramp from rest
- confidence: sure

## Reverse Play cannot restart after exhausting a mix clock's history
- where: packages/labkit/src/clock/transportControl.ts:43 (playedOut)
- scenario: Play a 10-second mix clock with 1 second of history forward to the end, then reverse it. The clock stops at its history horizon above 0 ms, as covered by the clock package's history tests. Pressing Play again applies a negative rate without restarting, so it stops at the same position again. A transport with replay enabled likewise never schedules the next run. The restart decision should recognize the boundary that actually stopped reverse playback.
- evidence: read
- severity: medium
- fix: packages/clock/src/types.ts, packages/clock/src/clock.ts, packages/labkit/src/clock/TrialTransport.tsx
- size: design
- cause: reverse exhaustion is inferred only from elapsed zero
- confidence: sure

## Releasing a stored-position hold publishes the same trial position multiple times
- where: packages/labkit/src/clock/recordPlayhead.ts:40 (recordPlayhead)
- scenario: Load a trial position at 2500 ms under a 1000 ms duration, then expand the duration to 3000 ms in place. The restore subscriber releases the hold and calls write when the repositioning seek notifies it. The ordinary clock subscriber sees a null pending position and also writes, including when the outer duration notification resumes. updateTrialClock creates fresh store state on each write, so observers get repeated updates for one restored position.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/trialClock.ts
- size: function
- cause: restore completion and ordinary notification both write
- confidence: sure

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

<!-- done: 7 findings, files read: 12 -->
