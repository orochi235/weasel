# Findings: clock

## A clock that is not seekable still moves backward and jumps forward when you declare it, override it, or write its duration or loop
- where: packages/clock/src/clock.ts:142 (applyRun), packages/clock/src/clock.ts:92 (setDuration)
- scenario: Take a clock declared `seekable: false` with a `mix`, which is the case `seekable: false` exists for ("time can only move by running: no seek"). Play it to elapsed 3000 at `duration: 1000, loop: true, origin: 0`. Then call `handle.declare({ ...spec, origin: 500 })`. `within = into + (run.origin - origin)` shifts the time within the pass back by 500, so elapsed becomes 2500. Shrinking `clock.duration` keeps `phase`, which also moves elapsed back; growing it moves elapsed forward by a jump. On the next sync, `followMix` either calls `mix.seek(2500)` (and `ClockSpec.mix` documents that a seek past the mix's tape throws, inside the frame loop) or syncs the mix forward over the whole jump in one step. `seek` refuses this on a clock that is not seekable, but these paths go around that check. They should either refuse the move on a clock that is not seekable or keep elapsed where it stands.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/types.ts
- size: function
- cause: seekability is checked only in `seek` and `rate`, not in the paths that place the run
- confidence: likely

## Changing an endless clock to a finite one gives a different elapsed through `clock.duration =` than through `declare` or `override`
- where: packages/clock/src/clock.ts:107 (setDuration, else branch) vs packages/clock/src/clock.ts:138 (applyRun)
- scenario: Take an endless clock (`duration` omitted) with `loop: true`, at elapsed 5000. Writing `clock.duration = 1000` clamps the total to the new span, which is infinite, so elapsed stays 5000 (pass 5). Calling `handle.override({ duration: 1000 })` or `declare({ duration: 1000, loop: true })` sets `finite` false, so `passOf` is skipped, pass is 0 and `into` is the whole elapsed. `placeIn(run, 0, 5000)` then clamps that to the first pass, giving elapsed 1000 at the end of pass 0. The same change of duration answers two ways depending on which path made it. With `loop` false the two agree only because both clamp to the span.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts
- size: function
- cause: endless→finite placement written twice with different rules
- confidence: sure

## A clock reopened from `at` with `start: 'end'` and an endless declaration opens without error, then throws on `reset()`
- where: packages/clock/src/clock.ts:327 (createClock / opening)
- scenario: `createClock({ start: 'end', loop: true, duration: 1000 }, { elapsed: 400, rate: 0 })` succeeds, because `run.elapsed` comes from `at` and `opening()` never runs. The first `handle.reset()` then throws "a run that never ends has no 'end' to start at". The same spec without `at` throws at creation, and `declare` refuses such a declaration. Reopening a record should refuse the spec up front just as opening one does.
- evidence: read
- severity: low
- fix: packages/clock/src/clock.ts
- size: line
- cause: the check for an endless run is skipped when `at` is given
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
