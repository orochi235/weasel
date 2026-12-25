## The property-test comparison treats finite and infinite readings as equal
- where: packages/clock/src/pbt.fixture.ts:33 (near)
- scenario: Comparing a finite duration with Infinity gives an infinite difference and an infinite tolerance. The property accepts unequal readings.
- evidence: read
- severity: low
- fix: packages/clock/src/pbt.fixture.ts
- size: line
- cause: nonfinite operands enter the relative tolerance calculation
- confidence: sure

## A clock accepts a mix on the wrong transport if both start at zero
- where: packages/clock/src/clock.ts:178 (openTransport)
- scenario: Pass a factory that builds a fresh blits mix on its own transport, for example by omitting the transport option. Both report now 0 at opening, so construction succeeds. Subsequent clock syncs and seeks drive only the clock's transport, leaving the returned mix behind. ClockSpec.mix promises to reject that wiring.
- evidence: read
- severity: medium
- fix: packages/clock/src/types.ts
- size: design
- cause: comparing timestamps in place of transport identity
- confidence: sure

## A declaration subscriber can reset using the previous opening rate
- where: packages/clock/src/clock.ts:304 (declare)
- scenario: Open paused, subscribe with a one-shot listener that unsubscribes and calls reset, then declare the same duration with rate 2. applyRun emits before declare assigns openRate. The reset leaves the clock paused even though rate 2 is the declaration the subscriber is reacting to.
- evidence: read
- severity: medium
- fix: packages/clock/src/run.ts
- size: function
- cause: notification precedes committing declaration metadata
- confidence: sure

## A recorded pass end can reopen in the following pass after the loop count changes
- where: packages/clock/src/hold.ts:96 (elapsedOn)
- scenario: Record elapsed 200 at the end of a two-pass run with 100 ms passes and a runtime loop override of 2. Hold that record on a three-pass clock with 200 ms passes. clockPosition records measured 100 and loop 2 but no passEnd because the source ended. The hold uses the destination's three passes to decide whether the source ended and goes to elapsed 400, the start of pass 2. Preserving the source's pass and shown time gives elapsed 300 in pass 1.
- evidence: read
- severity: medium
- fix: packages/clock/src/hold.ts
- size: function
- cause: source end inferred from destination loop count
- confidence: sure

## A recorded hold with an omitted origin follows new origins
- where: packages/clock/src/hold.ts:87 (elapsedOn)
- scenario: Save a normal zero-origin clock at elapsed 500 with clockPosition, which omits its unchanged origin. Load it with holdPosition as snapshotCommands does, then declare origin 100 on the same paused clock. The hold seeks back to elapsed 500 after declare puts it at elapsed 400. The displayed value becomes 600 instead of staying at the held 500.
- evidence: read
- severity: medium
- fix: packages/clock/src/hold.ts
- size: function
- cause: missing source origin resolved again on every span change
- confidence: sure

## A held position with a legacy record changes source duration as the clock resizes
- where: packages/clock/src/hold.ts:86 (elapsedOn)
- scenario: Hold a legacy record containing elapsed 1500 and no duration or measured fields on a two-pass clock with 1000 ms passes. Its position is pass 1 at 500 ms into the pass. Change the duration to 2000 ms. The hold now treats 1500 as a time originally recorded on a 2000 ms pass and seeks to pass 0, where keeping the original pass and shown time would seek to 2500.
- evidence: read
- severity: medium
- fix: packages/clock/src/hold.ts
- size: function
- cause: legacy source duration resolved again on every span change
- confidence: sure

## Shortening a mixed clock can leave elapsed beyond the new end
- where: packages/clock/src/run.ts:73 (setDuration)
- scenario: Run a single 10-second pass with a mix and keep 1000 to elapsed 8000, then set duration to 1000. The old phase maps to elapsed 800, but the seek is clamped to the history horizon near 7000. The resulting run reports elapsed beyond its 1000 ms end and ended true, losing the documented Phase 0.8 position. The same conflict occurs when a declaration or override shrinks the span behind the horizon.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts
- size: design
- cause: span changes commit before reconciling the transport history floor
- confidence: sure

## A clock can receive a frame after its registration is released
- where: packages/clock/src/useClockLoop.ts:98 (useClockLoop)
- scenario: Register two playing clocks, with the first clock's onFrame callback unmounting or releasing the second clock's only registration. The registry listener updates entries.current synchronously, but the frame loop still iterates the previous array and syncs the released clock, running its callbacks and advancing its mix after teardown. A newly shadowed clock can receive the same stray sync.
- evidence: read
- severity: medium
- fix: packages/clock/src/useClockLoop.ts
- size: function
- cause: frame iteration retains registrations replaced by callbacks
- confidence: sure

## runTo rejects a negative target that seek clamps to zero
- where: packages/clock/src/sync.ts:92 (runForward)
- scenario: Call runTo(Number.NEGATIVE_INFINITY) on a playing clock with a configured step. The target should clamp to the run start and the clock should pause in place if it has already passed that point. runTo clamps only the upper bound, so it throws and leaves the clock playing. The paired seek API already accepts the same input as the lower endpoint.
- evidence: read
- severity: low
- fix: packages/clock/src/sync.ts
- size: line
- cause: missing lower clamp before target validation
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

<!-- done: 9 findings, files read: 14 -->
