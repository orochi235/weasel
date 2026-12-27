## A held mix retains a weak-reference wrapper for every discarded view
- where: packages/labkit/src/clock/heldMix.ts:53 (createReaders)
- scenario: Keep a ClockFrames with a stepped blits mix mounted and alternate the frame interval between 250 and 300 ms. Sequence replaces cells at elapsed times that disappear, so newly mounted cells add new WeakRef objects. With no mix reads, or with every cell reading the same already-followed subject, follow never calls subjects to remove dead references. The shared run retains an ever-growing set even after the cells are collected.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dead readers pruned only during subject replay
- confidence: sure

## A stationary held mix keeps replaying subjects that a reader has stopped using
- where: packages/labkit/src/clock/heldMix.ts:57 (createReaders.note)
- scenario: Render a HeldClock at 500 ms with a stepped mix and a child that probes the currently selected item. Change the selection repeatedly while leaving the held time at 500 ms. Every new stepped subject is added to the same reads.now set, so each replay still probes every formerly selected item. Both the retained subject set and subsequent replay work grow with selection history.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: reader lifetime tracked by elapsed time alone
- confidence: sure

## Play cannot start a forward-only clock that opens at its end
- where: packages/labkit/src/clock/transportControl.ts:81 (transportControl.restart)
- scenario: Mount TrialTransport over { duration: 1000, start: 'end', seekable: false }. Play asks the handle to restart forward. The handle's nonseekable branch restarts at the declared opening of 1000 ms, so play sees an ended clock again and returns. The transport offers Play but can never play the available run. Setting replay also returns the clock to the same end.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts
- size: function
- cause: forward restart honors an opening with no playable time remaining
- confidence: sure

## Replacing a forward-only clock with a seekable one remaps elapsed time
- where: packages/labkit/src/clock/carriedPosition.ts:69 (carriedPosition)
- scenario: Run a forward-only clock with duration 1000 and three passes to elapsed 1500. Change the declaration to seekable with duration 2000 and keep three passes. The current clock's declaration path would keep 1500 because the current clock is forward-only. The replacement carries pass 1 and a measured duration of 1000 into positionOn, which opens in pass 1 at 2500 ms. The change jumps the playhead by a second.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: carry uses destination seekability to choose the position mapping
- confidence: sure

## ClockFrames scans all frame times before a late opening
- where: packages/labkit/src/clock/HeldClock.tsx:249 (reachableSweep.walk)
- scenario: Show an endless forward-only clock with a step and start it at an eight-hour elapsed position, sampling every millisecond with a cap of 10. The iterator yields the opening, then generates and discards 28.8 million earlier frame times before it can yield the second displayed cell. The cap limits the displayed frames but leaves this synchronous work on the render path.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/sweep.ts
- size: function
- cause: reachable frames filtered after enumeration from zero
- confidence: sure

## Changing speed can turn a pending reverse ramp into forward playback
- where: packages/labkit/src/clock/transportControl.ts:76 (transportControl.going)
- scenario: On a paused seekable clock halfway through a pass with the transport holding forward, call clock.ramp(-1, 500) and then set the transport speed to 2 before the first moving frame. playingNow sees the pending ramp, but going sees rate 0 and returns the held forward direction. setSpeed cancels the ramp and writes +2 instead of keeping the pending backward direction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending ramp direction ignored at zero rate
- confidence: sure

## Resolving a stored playhead writes the same trial record twice
- where: packages/labkit/src/clock/recordPlayhead.ts:40 (recordPlayhead)
- scenario: Restore a seekable trial at a stored position outside its current span, then grow the span to reach it. The restore listener clears the pending hold and calls write. In the same notification the recording listener sees the cleared hold and calls write again. Each call to updateTrialClock creates a fresh trial record and notifies the lab store.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/trialClock.ts
- size: function
- cause: restore completion and general clock notification both persist the position
- confidence: sure

## A held clock loses per-frame state for a supported mix wrapper
- where: packages/labkit/src/clock/HeldClock.tsx:75 (openPlaced)
- scenario: Use the wrapper pattern covered by heldMix.test.tsx, returning now and an x() that probes the inner mix, but cue the test's stepped spring. Mount HeldClock at 500 ms with step 10 and let a child call x() through useTrialMix. The wrapper fails the transport projection check, so openPlaced runs all the steps before the child can probe the subject. The spring is first evaluated at the held time in one leap, yielding a different state from probing the same subject on each 10 ms frame.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/heldMix.ts
- size: design
- cause: fallback run has no subject reader during its simulated frames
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

<!-- done: 8 findings, files read: 12 -->
