## A log axis over two decades that don't start on a power gets only two ticks, where one starting on a power gets seven
- where: packages/scale/src/log.ts:52 (logScale, powerTicks)
- scenario: `logScale({ domain: [2, 200], range: [0, 300] }).ticks()` (count 5). `first = floor(log10 2) = 0`, `last = ceil(log10 200) = 3`, so `last - first = 3` is not under `count / 2 = 2.5` and the 2s and 5s are skipped: the ticks are `[10, 100]`. The same two-decade span starting on a power, `[1, 100]`, gives `[1, 2, 5, 10, 20, 50, 100]`, and `[20, 1000]` (1.7 decades) gives six. Any domain that straddles decade boundaries at both ends (`[5, 500]`, `[0.2, 20]`, `[3, 300]`) is under-ticked to two labels. The decision should use the span the domain covers (`hi - lo` in logs, 2.0 here), not the outward-rounded decade count, which overstates it by up to two.
- evidence: read (traced by hand)
- severity: medium
- size: line
- cause: decade count rounded outward at both ends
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

<!-- done: 1 findings, files read: 12 -->
