# Findings: scale

## A tick or single-value domain below about 1e-20 labels as "0": `tickDecimals` stops at 20 places
- where: packages/scale/src/tickFormat.ts:16 (tickDecimals), packages/scale/src/linear.ts:56 (tickStep)
- scenario: `linearScale({ domain: [1e-25, 1e-25], range: [0, 100] })`: `tickStep` takes the step of a single value as
  `10 ** -tickDecimals([1e-25])`, and `tickDecimals` caps at `MAX_DECIMALS = 20`, so the step is 1e-20; `ticks()` gives
  `[1e-25]` and `tickFormat()(1e-25)` writes it to 20 places, `"0.00000000000000000000"`, which `formatNumber` trims
  to `"0"`. Likewise a column of given ticks at 3e-21, 5e-21 formatted with `formatTick(v, { decimals: tickDecimals(vs),
  step: 0 })` reads all zeros. `formatTick` only switches to an exponent below 1e-100, so values from 1e-100 to ~1e-20
  fall in a gap where neither path keeps their digits, against the doc's "each to a billionth of itself, so small
  ticks keep their digits". Expected: "1e-25" (or the digits written out).
- evidence: read
- severity: low
- fix: packages/scale/src/tickFormat.ts, packages/scale/src/linear.ts
- size: function
- cause: decimal count capped at 20 while the exponent fallback starts at 1e-100
- confidence: likely

## A log scale over a domain narrow for its magnitude places values with visible error
- where: packages/scale/src/log.ts:36 (logScale `along`), packages/scale/src/log.ts:79 (invert)
- scenario: `logScale({ domain: [1e15, 1e15 + 100], range: [0, 500] })`: `l1 - l0` is about 4.3e-14 while each
  `Math.log(v) / Math.log(10)` near 15 carries an absolute error of ~1e-15, so `position(1e15 + 50)` is off by several
  percent of the axis (tens of pixels) and adjacent values quantize to steps; `invert` has the matching error. The
  accurate `log1p((v - d0) / d0) / log1p((d1 - d0) / d0)` form is used only when the two logarithms are exactly equal,
  not when they merely differ by a few ulps. Expected: a near-linear, precise mapping, as the equal-logs branch gives.
- evidence: read
- severity: low
- size: function
- cause: switch to the log1p form keyed on exact equality rather than on relative span
- confidence: likely

## A log base close to 1 hangs `logScale` at construction: the linear-or-not probe lists every power
- where: packages/scale/src/log.ts:58 (logScale, `linear = … powerTicks(0, false).length < 2`)
- scenario: `logScale({ domain: [1, 1e300], base: 1.000001 })`: the logarithms span ~6.9e8, and `powerTicks(0, false)`
  runs with `every = 1`, building an array of ~6.9e8 values just to test whether at least two exist; the constructor
  hangs or runs out of memory. The thinned `ticks()` path would have stepped by `every`. Expected: the check counts
  the powers in the domain (`last - first`, then the end values) without enumerating them.
- evidence: read
- severity: low
- size: line
- cause: existence check enumerates the whole power range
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

<!-- done: 3 findings, files read: 12 -->
