## A mix on a separate transport passes the clock's ownership check
- where: packages/clock/src/clock.ts:172 (openTransport)
- scenario: A mix factory accidentally ignores its argument and returns a newly constructed blits mix on its own transport at time 0. The initial times match so creation succeeds, but syncing the clock leaves that mix behind. The factory contract says creation throws when the returned mix uses another transport.
- evidence: read
- severity: medium
- fix: packages/clock/src/types.ts
- size: design
- cause: time equality used as transport identity
- confidence: sure

## A declaration subscriber can reset using the previous declaration
- where: packages/clock/src/clock.ts:304 (declare)
- scenario: A clock starts at 500 with declared duration 500 and rate 1. Its subscriber calls reset once when a new declaration extends the duration to 1000 and sets rate 2. Subscribers see the new live span before the reset metadata is committed, so reset still opens at rate 1. A reset after declare returns opens at rate 2.
- evidence: read
- severity: medium
- fix: packages/clock/src/run.ts
- size: function
- cause: declaration metadata committed after synchronous notification
- confidence: sure

## A hold can reinterpret a recorded pass start as the previous pass's end
- where: packages/clock/src/hold.ts:96 (elapsedOn)
- scenario: Record elapsed 200 at the start of pass index 2 on a three-pass clock of duration 100, then hold that position on a paused two-pass clock of duration 150. The destination's loop count makes the recording look like the source run ended at 200, so the hold seeks to 250 in pass index 1. The recorded pass starts at 300 on the new scale, so the hold should wait at the current end with 300 pending.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: design
- cause: source end inferred from destination loop count
- confidence: sure

## Seeking to a fractional-duration pass's end can land in the next pass
- where: packages/clock/src/hold.ts:23 (seekInPass)
- scenario: With duration 0.1 and endless looping, seek to pass index 12 at elapsed 1.25 and then call seekInPass(clock, 0.1). Adding the duration to the pass start gives 1.3000000000000003, past the actual boundary at 1.3. The end flag cannot select the earlier pass because elapsed is already inside pass 13. The helper should land on the boundary as the end of pass 12.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: pass boundary calculated by addition instead of multiplication
- confidence: sure

## Endless-clock property comparisons accept any finite elapsed mismatch
- where: packages/clock/src/pbt.fixture.ts:32 (near)
- scenario: The clock property's model check passes the run span as the tolerance scale. For an endless clock this is Infinity, so a real elapsed of 200 and a model elapsed of 100 compare equal. Those cases should still check that the elapsed readings agree.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.pbt.test.ts
- size: line
- cause: infinite span produces infinite comparison tolerance
- confidence: sure

## Visibility gating ignores elements from a same-origin iframe
- where: packages/clock/src/useClockLoop.ts:28 (outOfSight), packages/clock/src/useClockLoop.ts:56 (syncObserved)
- scenario: A parent mounts the registry loop and renders the clock's view into a same-origin iframe using a portal. The registered resolver returns the actual element in the iframe. Its Element constructor differs from the parent's, so the view is never observed and its running clock keeps advancing even when the iframe is entirely offscreen.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: element detection uses the host realm's constructor
- confidence: sure

## The exposed frame step can disagree with the step used to run a clock
- where: packages/clock/src/clock.ts:290 (createClock)
- scenario: A seek-only-by-running consumer creates a clock with step 16, then assigns handle.step = 32 to use a coarser still-frame preview. Labkit's held-mix frame alignment reads 32, but runTo still defaults to the declaration's 16 and produces twice as many simulation steps. The public step and runTo need to agree, or the type should forbid changing the step.
- evidence: read
- severity: low
- fix: packages/clock/src/types.ts
- size: design
- cause: independent mutable step property and captured default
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

<!-- done: 7 findings, files read: 14 -->
