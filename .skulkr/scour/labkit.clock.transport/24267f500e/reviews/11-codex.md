## A held mix clock can no longer show earlier times after a forward move
- where: packages/labkit/src/clock/HeldClock.tsx:81 (reaches)
- scenario: Mount a seekable HeldClock with a mix, duration 2000 and keep 100 at 0, move it to 1000, then set at back to 0. The keeper reuses the clock because it is seekable, but its transport clamps the seek to its history horizon. Children still see a later elapsed time and mix state instead of the opening frame.
- evidence: read
- severity: medium
- size: function
- cause: seekability used as a guarantee of history coverage
- confidence: sure

## Changing a clock's step can move a pending restore to the wrong time
- where: packages/labkit/src/clock/carriedPosition.ts:63 (carriedPosition)
- scenario: Restore a seekable trial saved at elapsed 1700 in pass 1 of a 1000 ms pass onto a declaration with two 500 ms passes. Set the runtime duration to 600, so the clock still waits for 700 ms into pass 1, then change its declared step to force a reopen. The carried record has measured 1000 and a runtime duration override of 600. The new hold interprets the recorded elapsed against 600 and treats it as the end of its recorded pass. When the runtime duration grows to 700, the new hold places the clock at elapsed 1300 instead of 1400.
- evidence: read
- severity: medium
- fix: packages/clock/src/hold.ts
- size: function
- cause: runtime duration override takes precedence over the recorded measurement
- confidence: sure

## A renderer mounted under an already held time receives no initial frame
- where: packages/labkit/src/clock/HeldClock.tsx:211 (HeldAt)
- scenario: Keep a HeldClock at 250 ms and toggle on a child that draws exclusively in useClockFrame, as the HeldClock tests' Drawn does. The child subscribes, but the held object is unchanged and the clock has no host loop, so the renderer remains undrawn until the held time changes.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/hooks.ts
- size: function
- cause: frame delivery depends on the held position changing
- confidence: sure

## Replacing a forward-only clock changes which side of a pass boundary it shows
- where: packages/labkit/src/clock/carriedPosition.ts:49 (carriedPosition)
- scenario: Run a nonseekable 1000 ms one-pass trial to its end with the default start side, then change loop to 2 and change its step so the trial reopens it. The record names pass 0 at elapsed 1000, which recordedPlace interprets as its end. Reopening shows phase 1 of pass 0. An in-place declaration leaves the start side intact and shows phase 0 of pass 1. A renderer keyed to the current pass draws different content depending on whether step changed.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: design
- cause: the recorded end of a finite run cannot distinguish the underlying sides
- confidence: sure

## A held mix keeps dead reader entries as held clocks are replaced
- where: packages/labkit/src/clock/heldMix.ts:53 (createReaders)
- scenario: With a nonseekable stepped mix, repeatedly scrub a HeldClock forward and backward using the same declaration and probing the same subject. Each backward move opens a new clock and allocates a WeakRef entry. Dead entries are pruned only when a new stepped subject triggers follow, so the live run's Set grows for the duration of the editing session even after the old views are collected.
- evidence: read
- severity: medium
- size: function
- cause: weak reference cleanup only runs on refollow
- confidence: sure

## An endless held mix keeps all history despite a finite history setting
- where: packages/labkit/src/clock/heldMix.ts:84 (open)
- scenario: Use a HeldClock to preview a forward-only looping mix with step 16 and keep 2000. Advance the held time while reading a stepped subject. The shared run stores a history copy every step indefinitely, ignoring the specified retention limit, and moving the held time backward never releases the later history. A long-running preview grows memory with time played.
- evidence: read
- severity: medium
- size: design
- cause: full-run history forced for an unbounded run
- confidence: sure

## Reverse playback stalls permanently at the retained history boundary
- where: packages/labkit/src/clock/transportControl.ts:44 (playedOut)
- scenario: Play a seekable mix clock for 10 seconds with keep 1000, then run it backward until the transport stops at the earliest retained time, which is greater than zero. Press Play again. playedOut returns false, so Play simply sets a negative rate at a boundary that cannot move backward. The next sync stops again. The transport should recognize that reverse playback is exhausted and restart it.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: design
- cause: reverse endpoint assumes the clock can reach elapsed zero
- confidence: sure

## Changing the selected subject at a held time keeps stepping all earlier selections
- where: packages/labkit/src/clock/heldMix.ts:59 (createReaders.note)
- scenario: Keep a single HeldClock at 1500 ms and let its renderer probe the selected object in a stepped mix. Select A, then B, then C without changing the held time. Each new selected subject triggers replay, but the current read set still contains every prior selection because it only rotates when time changes. Further selections replay and retain every object ever selected at that time, including objects removed from the scene.
- evidence: read
- severity: medium
- size: design
- cause: reader sets accumulate by clock time rather than by active reads
- confidence: sure

## The first held frame of a stepped wrapper mix is computed without its subject
- where: packages/labkit/src/clock/HeldClock.tsx:75 (openPlaced)
- scenario: Return a ClockedMix wrapper from the factory, as the forwarding-wrapper test does, and have it forward a probe for a spring that steps by frame. Open HeldClock at 500 ms with a 10 ms step. The wrapper cannot be projected as a transport member, so openPlaced runs the clock before the child exists to probe its subject. The child's first probe lacks the per-frame spring state produced by playing those 50 frames with the subject read, and therefore shows a different pose.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/heldMix.ts, packages/clock/src/types.ts
- size: design
- cause: wrapper fallback advances before stateful reads can be registered
- confidence: sure

## A held preview continues using the old mix when its factory changes
- where: packages/labkit/src/clock/HeldClock.tsx:153 (sameDeclaration)
- scenario: Render a HeldClock preview whose spec uses a mix factory closing over the selected animation. Switch the selection from a climb patch to a spring patch at the same duration, using a new factory. The old spec stays in use because the comparison sees a mix on both specs. The preview keeps drawing the climb, even after the held time changes.
- evidence: read
- severity: medium
- size: design
- cause: declaration equality tracks mix presence without tracking a change in its content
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
<!-- done: 10 findings, files read: 12 -->
