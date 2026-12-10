## Rendering a new held time mutates the clock of the currently committed tree
- where: packages/labkit/src/clock/HeldClock.tsx:119 (HeldClock)
- scenario: Mount a held clock at 100 ms, then transition to 600 ms while a descendant suspends. The candidate render seeks the shared handle to 600 ms and synchronously notifies its committed subscribers, even though the screen still has the 100 ms props and the candidate can be abandoned. The committed clock should stay at 100 ms until the new time commits.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: mutation of a committed external store during render
- confidence: sure

## Advancing a held forward-only clock exposes its intermediate frames to mounted consumers
- where: packages/labkit/src/clock/HeldClock.tsx:70 (place)
- scenario: Mount a nonseekable clock at 300 ms with a 100 ms step and a child using useClockFrame, then change at to 700 ms. The reused handle emits 400, 500, 600 and 700 ms during the parent's render, so a child that sets state in that callback can trigger React's cross-component render-update warning. The child should receive the held frame after commit, with the intermediate steps private to the simulation.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/runTo.ts, packages/clock/src/clock.ts
- size: design
- cause: simulated stepping emits public frame events
- confidence: sure

## Updating the history window on a held mix leaves the old seek limit in effect
- where: packages/labkit/src/clock/HeldClock.tsx:96 (sameDeclaration)
- scenario: Hold a looping mix at 1000 ms with keep set to 50 ms, then render the same declaration with keep set to 2000 ms and at set to 100 ms. The equality check reuses the handle with the old history window, so the seek can clamp to its retained horizon instead of reaching 100 ms on the newly declared clock.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: declaration equality omits keep
- confidence: sure

## Decimal pass boundaries can show the next pass's start instead of the previous pass's end
- where: packages/labkit/src/clock/HeldClock.tsx:51 (endsPass)
- scenario: Hold a loop with duration 1000 / 60 at the elapsed time 3 * duration. The product is a pass boundary, but its remainder against duration is nonzero in binary floating point, so the seek uses the start edge and shows pass 3 instead of the end of pass 2.
- evidence: read
- severity: low
- fix:
- size: line
- cause: modulo disagrees with the clock's pass-boundary calculation
- confidence: sure

## Adding a mix to an existing held clock leaves its descendants without one
- where: packages/labkit/src/clock/HeldClock.tsx:96 (sameDeclaration)
- scenario: Mount a held clock with only duration while an animation asset loads, then supply a mix factory while keeping the timing fields. The old declaration still wins and useTrialMix continues returning null, although opening the new declaration would create a mix.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: declaration equality ignores whether a mix is present
- confidence: sure

## A throwing frame listener leaves a stepped clock playing
- where: packages/labkit/src/clock/runTo.ts:17 (runTo)
- scenario: Run a clock toward 500 ms in 100 ms steps and let a frame listener throw at 100 ms. The exception exits before the final rate reset and rebase, so the caller receives the exception and the clock is left running at rate 1 on the synthetic timeline. The operation should restore the paused and rebased state on failure.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup only runs on successful completion
- confidence: sure

## A tiny positive step can make the synchronous stepping loop nonterminating
- where: packages/labkit/src/clock/runTo.ts:19 (runTo)
- scenario: Pass a positive step of Number.MIN_VALUE for a one-second forward-only clock. The calculated iteration count is Infinity, decrementing it never changes it, and repeated additions of the step eventually stop changing the synthetic timestamp far short of the target. The operation should reject an unworkable step or fail when its timestamp stops advancing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unchecked iteration count and timestamp progress
- confidence: sure

## Reverse playback on an unbounded clock cannot restart from zero
- where: packages/labkit/src/clock/transportControl.ts:42 (playedOut)
- scenario: Open a seekable clock at 1000 ms with no duration and rate -1, and let it stop at zero. The predicate reports that the run has not played out, so replay never schedules and another Play merely assigns a negative rate at zero, which stops again on sync. Reverse exhaustion should be recognized at zero, with a defined finite restart point or an unavailable restart when the run has none.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/TrialTransport.tsx
- size: function
- cause: reverse exhaustion depends on a finite forward duration
- confidence: sure

## The replay timer can play a clock after a manual change
- where: packages/labkit/src/clock/TrialTransport.tsx:51 (TrialTransport)
- scenario: With replay due, manually change a clock through another transport so its hold becomes touched and move it away from the end while it is paused. If the timer runs before React has flushed the old effect's cleanup, it reads the new hold but plays anyway. The callback should check the live touched and played-out state before starting.
- evidence: read
- severity: low
- fix:
- size: line
- cause: timer eligibility is checked only at effect setup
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
<!-- done: 9 findings, files read: 9 -->
