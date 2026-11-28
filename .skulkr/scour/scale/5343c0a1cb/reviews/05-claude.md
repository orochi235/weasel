## A log axis spanning one or two decades off the powers loses its 2s and 5s, keeping only the powers
- where: packages/scale/src/log.ts:51 (logScale, powerTicks)
- scenario: `logScale({ domain: [0.5, 20], range: [0, 300] }).ticks()` (base 10, count 5): l0 = -0.301 and l1 = 1.301, so `first = floor(lo) = -1` and `last = ceil(hi) = 2`, and `last - first = 3` is not `< count / 2 = 2.5`. `steps` becomes `[1]`, so the ticks are `[1, 10]`. The narrower `[1, 10]` gives `[1, 2, 5, 10]`, and `[2, 200]` (two decades) gives just `[10, 100]`. The decade count is taken between the powers just outside each end, so it overstates the span by up to two decades whenever an end is not a power. Ordinary data ranges get two labels where a one-decade axis gets four. The test should count decades the domain actually covers (`hi - lo`, or the powers inside it).
- evidence: read (traced by hand)
- severity: medium
- size: line
- cause: decade span measured between floor/ceil powers outside the domain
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
