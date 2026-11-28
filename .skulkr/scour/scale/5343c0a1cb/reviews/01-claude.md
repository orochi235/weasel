# Findings: scale

## warpTicks is quadratic in the tick count, so a large `count` hangs a pow or warp scale's `ticks`
- where: packages/scale/src/warp.ts:72 (warpTicks)
- scenario: `powScale({ domain: [0, 1e6], range: [0, 1], exponent: 0.5 }).ticks(200_000)`. `tickCount` lets `n` go up to 250,000. Each of the n+1 `roundNear` calls filters 11 candidates with `taken.includes(c)` over every tick placed so far, about 11·n²/2 comparisons (≈3e11 at the cap). The call hangs where a linear scale's `ticks` at the same count returns at once. The cap is meant to stop a hang ("short of a hang"), so the work should stay linear, using a `Set` for `taken`.
- evidence: read
- severity: low
- fix: packages/scale/src/warp.ts
- size: function
- cause: linear `includes` over the ticks placed so far
- confidence: sure

## formatInstant writes years past 9999 without ISO 8601's `+`, so they don't sort as years
- where: packages/scale/src/time.ts:105 (isoYear)
- scenario: `formatInstant(Date.UTC(12000, 0, 1), 'year')` gives `"12000"`, which sorts before `"9999"`. ISO 8601 expanded years read `+012000`. A `Date` holds years up to 275760, and the docstring promises years that "read and sort as years". The fix is to sign years above 9999 the way negative years already are.
- evidence: read
- severity: low
- size: line
- cause: only negative years get a sign
- confidence: sure

## logScale accepts an infinite domain end and maps every value to NaN instead of throwing
- where: packages/scale/src/log.ts:28 (logScale)
- scenario: `logScale({ domain: [1, Infinity], range: [0, 100] })` passes the `d0 > 0 && d1 > 0` guard. `l1` is Infinity, so `position(10)` is `(1 - 0) / Infinity` → 0 for every finite value, `ticks()` is `[]`, and `invert` returns Infinity for anything past the start. The guard already rejects a base that isn't finite. A domain end that isn't finite should throw the same way, rather than giving an axis where every value sits at `r0`.
- evidence: read
- severity: low
- size: line
- cause: guard checks only the sign, not finiteness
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
