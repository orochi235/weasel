## `declare`/`override` and a `duration` write place a looping clock differently when an endless run gets a finite duration
- where: packages/clock/src/clock.ts:142 (applyRun) vs packages/clock/src/clock.ts:96 (setDuration)
- scenario: `createClock({ loop: true, rate: 1 })` (no duration yet, content not loaded) plays to `elapsed` 7000. The content arrives and the host calls `declare({ duration: 2000, loop: true })`: `applyRun` takes `{ pass: 0, into: 7000 }` (the old duration is not finite), and `placeIn(run, 0, 7000)` clamps it to the end of pass 0, so the playhead jumps back to 2000 (pass 0, phase 1, edge). Writing `clock.duration = 2000` instead goes through `setDuration`'s non-finite branch, which keeps `elapsed` 7000 (pass 3, phase 0.5). The same transition gets two different answers depending on which API carries it, and the `declare` answer throws away 5 s of a looping run. One rule should serve both, through one helper.
- evidence: read (traced both branches by hand)
- severity: medium
- fix: packages/clock/src/clock.ts
- size: function
- cause: endless-to-finite transition handled separately in two places
- confidence: sure

## `holdPosition` writes a pass's end as `pass * d + d`, which can round past the pass line and land in the next pass
- where: packages/clock/src/hold.ts:84 (elapsedOn)
- scenario: When a held position is re-placed after a `duration` or `origin` change and its shown time clamps to the new pass's end (`within === clock.duration`), `elapsedOn` returns `pass * clock.duration + within` with line `'end'`. In floating point that sum is not always `(pass + 1) * clock.duration`. For `d = 0.1, pass = 5` it is 0.6, while the line is 0.6000000000000001. That lands at phase 0.9999999999999998 instead of 1, so `clockPosition` then records no `passEnd`. When the sum rounds above the line instead, `seek(…, 'end')` lands just past the start of the next pass (`edge` only applies to an exact line), so the hold shows the wrong pass. `placeIn` in clock.ts already handles this case (it writes `line` when the sum rounds onto or past it, comment at clock.ts:73); hold.ts repeats the arithmetic without that guard.
- evidence: read (rounding example computed by hand)
- severity: low
- fix: packages/clock/src/hold.ts (write `(pass + 1) * clock.duration` when `end`, or share placeIn's rule)
- size: line
- cause: pass end built as a sum instead of the line product
- confidence: likely

## `shownInPass` adds `origin` to `elapsed` before subtracting the pass start, so a fractional origin is lost far out
- where: packages/clock/src/hold.ts:9 (shownInPass)
- scenario: Take a long looping clock (`loop: true`, `duration` 1000, `origin` 0.5) with `elapsed` around 1e17, where one ulp is 16. `clock.origin + clock.elapsed` rounds the 0.5 away before `- clock.pass * clock.duration` runs, so the shown time is off by up to an ulp of `elapsed`, not of the time within the pass. It should be `origin + (elapsed - pass * duration)`.
- evidence: read
- severity: low
- fix: packages/clock/src/hold.ts
- size: line
- cause: evaluation order adds the large term first
- confidence: sure

## Files read
packages/clock/src/clock.ts
packages/clock/src/hold.ts
packages/clock/src/index.ts
packages/clock/src/mixFollow.ts
packages/clock/src/pbt.fixture.ts
packages/clock/src/place.ts
packages/clock/src/ramp.ts
packages/clock/src/react.ts
packages/clock/src/registry.ts
packages/clock/src/speeds.ts
packages/clock/src/types.ts
packages/clock/src/useClockLoop.ts
packages/clock/src/validate.ts

<!-- done: 3 findings, files read: 13 -->
