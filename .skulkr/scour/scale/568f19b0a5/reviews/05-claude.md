# scale audit findings

## spacedTicks has no cap on how many ticks it lays, so a tiny minSpacing or a large negative inset hangs
- where: packages/scale/src/linear.ts:107 (spacedTicks)
- scenario: `linearScale({ domain: [0, 1], range: [0, 1000] }).spacedTicks({ minSpacing: 1e-9 })` gives a step of 1e-12 and loops about 1e12 times building the array; `inset: -1e9` (inset is never checked for sign) does the same by pushing `first`/`last` far past the domain, and also returns ticks outside the domain. `countable` only guards against `i++` stalling, not against the count. A caller deriving `minSpacing` from a measured label width of ~0 (an empty label, a font not yet loaded) reaches it. Should clamp the tick count (or reject a spacing that yields more ticks than `length` range units allow) and hold `inset` to ≥ 0.
- evidence: read
- severity: low
- size: function
- cause: unbounded loop count, unvalidated inset
- confidence: sure

## Exported stepTicks returns [] for a negative step, and loops without bound for a tiny one
- where: packages/scale/src/linear.ts:82 (stepTicks)
- scenario: `stepTicks(0, 10, -1)` → `first = 0`, `last = -10` → `[]` rather than the ticks of |step| or a thrown error; `stepTicks(0, 1e6, 1e-9)` builds 1e15 entries. It is part of the public barrel (`index.ts`), so callers other than the scales reach it with their own step. Internal callers pass `tickStep` results and are safe.
- evidence: read
- severity: low
- size: function
- cause: no step validation, unbounded loop
- confidence: sure

## timeScale gives zero or one tick across any domain shorter than about two seconds
- where: packages/scale/src/time.ts:32 (INTERVALS / intervalFor)
- scenario: `timeScale({ domain: [t, t + 500], range: [0, 800] }).ticks()` picks the finest interval, 1 s, and returns at most one tick; a 300 ms span of a profiler or animation timeline usually gets none, so its axis is blank. The interval table stops at whole seconds, so nothing finer than 1 s can ever be chosen; it should fall back to a millisecond 1/2/5 grid (`tickStep`) below a second, with `formatInstant` writing milliseconds.
- evidence: read
- severity: low
- size: function
- fix: packages/scale/src/time.ts
- cause: interval table has no sub-second rungs
- confidence: sure

## Files read
packages/scale/src/band.ts
packages/scale/src/index.ts
packages/scale/src/linear.ts
packages/scale/src/log.ts
packages/scale/src/ordinal.ts
packages/scale/src/pbt.fixture.ts
packages/scale/src/polar.ts
packages/scale/src/replacedFormat.ts
packages/scale/src/tickFormat.ts
packages/scale/src/time.ts
packages/scale/src/types.ts
packages/scale/src/warp.ts

<!-- done: 3 findings, files read: 12 -->
