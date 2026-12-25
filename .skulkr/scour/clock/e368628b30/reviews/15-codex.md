## A mix on a different transport passes the ownership check
- where: packages/clock/src/clock.ts:178 (openTransport)
- scenario: Supply a blits mix on its own fresh transport at time zero. Its initial time equals the clock transport's time, so initialization accepts it. Subsequent clock syncs drive the supplied transport while the mix stays on its own. The declaration promises to throw for a mix on a different transport.
- evidence: read
- severity: medium
- fix: packages/clock/src/types.ts
- size: design
- cause: matching timestamps used as proof of ownership
- confidence: sure

## Reset from a declaration subscriber uses the preceding opening rate
- where: packages/clock/src/clock.ts:304 (declare)
- scenario: Create a paused clock and subscribe a listener that unsubscribes itself and resets on the next declaration. Declare rate 2. The listener sees the new declaration event but reset opens paused because the opening rate is assigned only after the event.
- evidence: read
- severity: medium
- fix: packages/clock/src/run.ts
- size: function
- cause: synchronous notification before the declaration is fully committed
- confidence: sure

## Assigning the handle's frame step has no effect on runTo
- where: packages/clock/src/clock.ts:290 (createClock)
- scenario: Create a handle without a step, set its public writable step to 16, and call runTo(100). The displayed step is 16 but runTo still defaults to NaN and throws. An implementation that treats the step as fixed would need a readonly declaration.
- evidence: read
- severity: medium
- fix: packages/clock/src/types.ts
- size: design
- cause: separate writable handle field and captured spec default
- confidence: sure

## Holding a recorded pass start can restore it into the previous pass
- where: packages/clock/src/hold.ts:96 (elapsedOn)
- scenario: Record the start of pass two at elapsed 100 on a three-pass clock of duration 100. Hold that record on a one-pass clock of duration 200. The destination's pass count makes the source reading look ended, so the hold seeks to elapsed 100 and reports no pending time. The recorded pass would start at 200 and the hold promises to retain its pass and shown time.
- evidence: read
- severity: medium
- fix: packages/clock/src/types.ts, packages/clock/src/clock.ts
- size: design
- cause: destination pass count used to infer source end
- confidence: sure

## A recorded default origin inherits the destination's new origin
- where: packages/clock/src/hold.ts:87 (elapsedOn)
- scenario: Record elapsed 300 at declared origin 0 and duration 1000 using clockPosition, then hold the record on a clock with origin 100 and the same duration. The record omits origin, so the restored clock shows 400. Keeping the recorded shown time of 300 requires elapsed 200.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: design
- cause: records omit the effective origin when it equals the declaration
- confidence: sure

## A span shrink can leave a mixed clock beyond its new end
- where: packages/clock/src/run.ts:130 (applyRun)
- scenario: Play a mixed clock of duration 1000 to elapsed 900 with keep 100, long enough for the history horizon to move beyond 500. Declare duration 500. The placement requests elapsed 500 but seekTransport clamps it up to the horizon of the old transport. The clock therefore reports elapsed past the new run's end despite the declaration's clamping contract.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts
- size: design
- cause: run clamping conflicts with the transport history floor
- confidence: sure

## The property-test tolerance accepts any finite position on an endless run
- where: packages/clock/src/pbt.fixture.ts:32 (near)
- scenario: The clock model check passes the run span as scale. For a run with no duration or with endless looping that scale is Infinity, so even elapsed 100 versus expected elapsed 500 passes the comparison. Model checks on these declarations should detect a finite discrepancy.
- evidence: read
- severity: medium
- size: line
- cause: infinite scale disables the tolerance bound
- confidence: sure

## Removing a clock during another clock's frame still lets it advance once
- where: packages/clock/src/useClockLoop.ts:98 (useClockLoop)
- scenario: Register playing clocks A and B in that order. In A's onFrame callback release B's registration. Registry attachment replaces entries.current synchronously, but the current frame still iterates the previous array and syncs B after its release.
- evidence: read
- severity: medium
- size: function
- cause: iteration continues over registrations removed during a sync
- confidence: sure

## Visibility targets in popout windows bypass clock gating
- where: packages/clock/src/useClockLoop.ts:28 (outOfSight)
- scenario: Mount the frame loop in the main window and register a target in a same-origin popout. The target is a valid Element in its own window and can be outside the viewport. Both the observation and visibility checks use the main window's Element constructor, so the clock treats the popout target as always visible.
- evidence: read
- severity: low
- size: function
- cause: realm-local instanceof checks
- confidence: sure

## A failed sync can strand the only playing clock
- where: packages/clock/src/useClockLoop.ts:108 (useClockLoop)
- scenario: Provide the hook's injected frame clock and send one invalid timestamp followed by valid timestamps on subsequent requests. The sole playing clock rejects the invalid timestamp. The catch skips its liveness check and the loop requests no subsequent frame, so playback remains stranded even though the clock still needs frames.
- evidence: read
- severity: low
- size: line
- cause: failed sync bypasses the reschedule check
- confidence: sure

## Files read

packages/clock/src/clock.ts
packages/clock/src/hold.ts
packages/clock/src/index.ts
packages/clock/src/pbt.fixture.ts
packages/clock/src/place.ts
packages/clock/src/react.ts
packages/clock/src/reading.ts
packages/clock/src/registry.ts
packages/clock/src/run.ts
packages/clock/src/speeds.ts
packages/clock/src/sync.ts
packages/clock/src/types.ts
packages/clock/src/useClockLoop.ts
packages/clock/src/validate.ts
<!-- done: 10 findings, files read: 14 -->
