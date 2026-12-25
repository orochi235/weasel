## A declaration notifies before its reset settings and override base take effect
- where: packages/clock/src/clock.ts:304 (declare)
- scenario: Create a paused clock, subscribe with a one-shot listener that unsubscribes and calls reset, then declare a rate of 2. The listener resets to rate 0 because applyRun emits before declare updates openRate. A reset triggered by that notification should use the new declared rate. A listener that calls override likewise reads the old declaration and can restore its duration or origin.
- evidence: read
- severity: medium
- fix: packages/clock/src/run.ts
- size: function
- cause: notification before declaration commit
- confidence: sure

## A nested override can leave a different override stored from the one applied
- where: packages/clock/src/clock.ts:311 (override)
- scenario: With a 100 ms declaration, subscribe with a one-shot listener that unsubscribes and overrides duration to 300 ms. Call override with 200 ms. The clock reads 300 ms, then the outer call stores 200 ms. The next declare reapplies 200 ms even though the latest override was 300 ms.
- evidence: read
- severity: medium
- fix: packages/clock/src/run.ts
- size: function
- cause: override assignment after notification
- confidence: sure

## A held interior pass boundary becomes the preceding pass when the loop count shrinks
- where: packages/clock/src/hold.ts:96 (elapsedOn)
- scenario: Record elapsed 200 at the start of pass 2 on a 100 ms clock with three passes, using clockPosition. Hold that record on a 150 ms clock with two passes. The code compares elapsed against the destination pass count in the source duration, treats the record as the end of pass 1, and seeks to 250. The recorded position maps to elapsed 300, with its original pass available again if the run grows.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: design
- cause: destination pass count used to decode source position
- confidence: sure

## The property-test comparator accepts finite values as close to infinity
- where: packages/clock/src/pbt.fixture.ts:32 (near)
- scenario: Compare an endless span of Infinity with a mistakenly finite span such as 1000. Both the absolute difference and the computed tolerance are Infinity, so the comparator returns true. Unequal finite and infinite values should fail the comparison.
- evidence: read
- severity: low
- size: line
- cause: infinite tolerance
- confidence: sure

## A mix on the wrong transport can pass the opening check
- where: packages/clock/src/clock.ts:178 (openTransport)
- scenario: A mix factory calls blits' mix with a freshly created transport of its own. Both transports start at 0, so the equality check accepts the mix despite the documented exception. Syncing the clock advances its transport alone, leaving the returned mix at the old time.
- evidence: read
- severity: medium
- fix: packages/clock/src/types.ts
- size: design
- cause: time equality used as transport identity
- confidence: sure

## A ramp that touches the end and reverses stops only if a frame lands on the turn
- where: packages/clock/src/sync.ts:18 (endPassed)
- scenario: On a 100 ms run at elapsed 75 and rate 1, sync at host time 0 and ramp to -1 over 100 ms. Sync at 50 and playback stops at elapsed 100. Sync directly at 100 instead and the peak is exactly 100, so the strict overshoot check misses it and playback returns to 75 at rate -1. Both frame schedules reach the same run end and should stop there.
- evidence: read
- severity: medium
- size: function
- cause: exact boundary contact omitted from turn detection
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

<!-- done: 6 findings, files read: 14 -->
