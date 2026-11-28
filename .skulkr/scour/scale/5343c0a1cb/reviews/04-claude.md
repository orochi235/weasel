## A log scale whose domain holds only one power of the base ticks linearly, leaving most of a wide axis bare
- where: packages/scale/src/log.ts:71 (logScale, `linear`)
- scenario: `logScale({ domain: [2, 90], range: [0, 300] }).ticks()` — `powerTicks(0, false, 2)` finds only 10, so `linear` is true and ticks are `domainTicks(2, 90, 20)` = 20, 40, 60, 80. On the log axis 20 sits at log(10)/log(45) ≈ 0.60 of the range, so the bottom 60% of a 45× axis has no tick at all ([1.1, 99] leaves 64% bare). The comment's premise ("fewer than two powers is nearly linear") is false for anything spanning close to two decades. The thinned path (`powerTicks(n)`, which adds 2s and 5s under base 10) would give 2, 5, 10, 20, 50 here. The gate should count the thinned ticks, or a ratio of the ends, rather than bare powers.
- evidence: read
- severity: medium
- size: line
- cause: linear fallback gated on bare powers, not on the ticks the log path would lay
- confidence: sure

## warpTicks is quadratic in the tick count, so a large count hangs
- where: packages/scale/src/warp.ts:73 (warpTicks); packages/scale/src/warp.ts:44 (roundNear, `taken.includes`)
- scenario: `powScale({ domain: [0, 1e6], range: [0, 1e6], exponent: 0.5 }).ticks(250_000)` — `tickCount` allows up to 250 000 (MAX_TICKS/4, documented as "short of a hang"). Each of n+1 iterations runs `taken.includes` on up to eleven candidates over an array of up to n entries, about 7e11 comparisons. Linear and log ticks at that count finish in linear time. A `Set` for `taken` would fix it. Counts this large only come from a computed `width / spacing`, which is why this is rated low.
- evidence: read
- severity: low
- size: function
- cause: linear membership test on a growing array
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
