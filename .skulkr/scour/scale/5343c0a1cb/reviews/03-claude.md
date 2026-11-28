## A log scale spanning up to two decades with only one power inside ticks linearly, leaving most of the axis bare
- where: packages/scale/src/log.ts:69 (logScale, `linear`)
- scenario: `logScale({ domain: [2, 99], range: [0, 300] }).ticks()` → `powerTicks(0, false, 2)` finds only 10, so `linear` is true and ticks are `tickStep(2, 99, 5)` = 20 → `[20, 40, 60, 80]`. On the log axis 20 sits at log(10)/log(49.5) ≈ 59% of the range, so the lower 59% has no tick at all and the four ticks crowd the top 40%. The same applies to `[0.3, 8]` (only 1 inside → 2, 4, 6, 8) and `[15, 900]` (only 100 inside → 200…800, bottom ~63% empty). The comment's premise ("a domain holding fewer than two powers is nearly linear across it") does not hold: these domains span 1.4–1.8 decades. They should get 1/2/5 multiples (2, 5, 10, 20, 50 for `[2, 99]`), which `powerTicks` already produces for few decades. Only domains within about a factor of ~3 are nearly linear.
- evidence: read
- severity: medium
- fix: packages/scale/src/log.ts
- size: function
- cause: linear fallback keyed on power count, not 1/2/5 count or span
- confidence: sure

## warpTicks is quadratic in the tick count, so a large count hangs
- where: packages/scale/src/warp.ts:72 (warpTicks → roundNear `taken.includes`)
- scenario: `powScale({ domain: [0, 1e9], range: [0, 1], exponent: 0.5 }).ticks(1e6)` (for example a `width / spacing` with a tiny spacing). `tickCount` caps n at 250 000, which is meant to keep work short of a hang. But each of the n+1 `roundNear` calls filters about 11 candidates with `taken.includes(c)` over the growing `out` array, which is on the order of 11 · n²/2 ≈ 3·10¹¹ comparisons. Linear and log scales stay linear-time at the same cap, so only warp and pow scales stall.
- evidence: read
- severity: low
- size: line
- cause: array `includes` as the taken-set
- confidence: likely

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

<!-- done: 2 findings, files read: 12 -->
