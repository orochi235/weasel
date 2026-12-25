## A declaration subscriber can reset against the previous opening
- where: packages/clock/src/clock.ts:304 (createClock.declare)
- scenario: A subscriber resets once when a declaration changes the opening rate from 1 to 2. The declaration emits before committing its opening rate and end, so that reset uses rate 1. A guarded subscriber that declares again can also leave the inner live span paired with the outer stored declaration.
- evidence: read
- severity: medium
- fix: packages/clock/src/run.ts
- size: function
- cause: notifications before declaration commit
- confidence: sure

## An override subscriber can replace the live span while the outer override wins in storage
- where: packages/clock/src/clock.ts:311 (createClock.override)
- scenario: A one-shot subscriber reacts to an override of 200 ms by overriding it to 300 ms. The clock shows 300 ms, but the outer call stores 200 ms on return, so the next declaration reapplies 200 ms.
- evidence: read
- severity: medium
- fix: packages/clock/src/run.ts
- size: function
- cause: notifications before override commit
- confidence: sure

## A mix on an independent transport passes the ownership check
- where: packages/clock/src/clock.ts:178 (openTransport)
- scenario: A factory returns a freshly created mix on its own transport. Both clocks start at 0, so the documented exception is skipped and syncing the clock leaves the independent mix behind.
- evidence: read
- severity: medium
- fix: packages/clock/src/types.ts
- size: design
- cause: time equality used as transport identity
- confidence: sure

## Holding a recorded pass start can restore the preceding pass end
- where: packages/clock/src/hold.ts:96 (elapsedOn)
- scenario: Record elapsed 200 at the start of pass 2 on a three-pass clock with duration 100. Hold that record on a two-pass clock with duration 150. The helper treats 200 as the end of the recorded run using the destination's loop count, so it seeks to 250 in pass 1 instead of mapping to the start of pass 2 at 300 and clamping to the destination.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: design
- cause: source pass inferred from destination loop count
- confidence: sure

## Property comparisons accept finite and infinite readings as equal
- where: packages/clock/src/pbt.fixture.ts:32 (near)
- scenario: Comparing a finite reading with Infinity gives Infinity on both sides of the tolerance comparison, so the comparison passes. A check of an endless span can therefore pass when it got a finite result.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nonfinite values included in tolerance
- confidence: sure

## The model's elapsed check accepts any finite mismatch on an endless run
- where: packages/clock/src/pbt.fixture.ts:33 (near)
- scenario: The stateful clock property passes the run span as its comparison scale. With a finite duration and loop: true, that scale is Infinity, so even a model at 100 ms and a clock at 200 ms compare equal.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.pbt.test.ts
- size: line
- cause: infinite scale in tolerance
- confidence: sure

## Shrinking a mixed clock can leave elapsed past the new end permanently
- where: packages/clock/src/clock.ts:53 (seekTransport)
- scenario: Run an endless clock with a mix and keep: 100 to 1000 ms. Set duration to 200 ms. The duration setter clamps the requested seek to 200, but the transport seek clamps it back up to its history horizon at or after 900. The clock is ended with elapsed outside its run, and subsequent forward syncs trying to stop it at 200 use the same unreachable seek.
- evidence: read
- severity: medium
- fix: packages/clock/src/run.ts, packages/clock/src/sync.ts
- size: design
- cause: span committed before checking transport reach
- confidence: sure

## A ramp that exactly touches the end can stop or reverse depending on frame timing
- where: packages/clock/src/sync.ts:19 (endPassed)
- scenario: Start a 100 ms clock at elapsed 75 with rate 1, sync at host time 0, and ramp to -1 over 100 ms. Syncing at 50 lands exactly at 100 and stops because it moved forward to the end. A single sync at 100 sees the same turning point but ignores equality, so the clock returns to 75 with rate -1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inconsistent boundary equality tests
- confidence: sure

## Running to a position already reached leaves the host timestamp anchored
- where: packages/clock/src/sync.ts:116 (runForward)
- scenario: Sync a playing clock through 100 ms, call runTo at the current elapsed with a valid step, then resume before the next real sync. The no-advance path pauses without rebasing, so the next sync counts from the previous host timestamp. The advancing path rebases on completion and the API promises that the next real sync counts from nothing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing rebase on early path
- confidence: sure

## Elements created in another window are treated as always visible
- where: packages/clock/src/useClockLoop.ts:28 (outOfSight)
- scenario: Register an element created in a same-origin popout or iframe as a clock target, then scroll it out of view. Both element checks use the ambient Element constructor, so the target is never observed and the clock keeps syncing while offscreen.
- evidence: read
- severity: low
- fix:
- size: function
- cause: realm-dependent element checks
- confidence: sure

## A failed sync can strand a clock that is still playing
- where: packages/clock/src/useClockLoop.ts:108 (useClockLoop)
- scenario: The only active clock has a mix whose frame callback throws once. The loop catches the error and skips the check that would keep frames requested. After the error surfaces, the clock still has a nonzero rate but no frame scheduled. It remains frozen until an external change requests one.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: failed sync bypasses liveness check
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

<!-- done: 11 findings, files read: 14 -->
