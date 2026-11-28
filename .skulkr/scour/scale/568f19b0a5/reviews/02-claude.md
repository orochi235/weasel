## `niceDomain` leaves a single-value domain's far end unrounded
- where: packages/scale/src/linear.ts:126 (niceDomain)
- scenario: `linearScale({ domain: [7.3, 7.3], range, nice: 5 })` (a chart whose data holds one value, or all-equal values) → domain `[0, 7.3]`; `ticks()` then gives 0, 2, 4, 6 (or 0..7) and the axis ends at 7.3 with no tick on it. The doc says the domain is "widened to whole steps of a tick grid"; it should become `[0, 8]`, as `niceDomain([0, 7.3])` gives. The same holds for a negative value (`[-7.3, 0]`). Not ruled in `docs/unruled.md`, and no test covers a nonzero single value.
- evidence: read
- severity: medium
- size: line
- cause: equal-ends branch returns the zero-anchored span without widening it
- confidence: sure

## `tickDecimals` caps at 20 places, so a given column of ticks below 1e-20 labels as all zeros
- where: packages/scale/src/tickFormat.ts:12 (tickDecimals)
- scenario: explicit ticks `[1e-25, 2e-25, 3e-25]` → `tickDecimals` returns 20 → `formatTick(1e-25, { decimals: 20, step: 0 })` takes the `toFixedPlain` path (1e-25 ≥ FINEST_STEP) → "0.00000000000000000000" for every label. The docstring promises "small ticks keep their digits". `formatTick` already allows 100 places, so the cap could be 100. log.ts:70 works around the cap for its own labels, which confirms the cap is known to bite.
- evidence: read
- severity: low
- size: line
- cause: MAX_DECIMALS 20 below formatTick's 100
- confidence: sure

## `logScale` with a base near 1 walks every power across the domain while it is being built
- where: packages/scale/src/log.ts:59 (logScale, `linear` via powerTicks(0, false))
- scenario: `logScale({ domain: [1e-300, 1e300], range, base: 1.000001 })` → `powerTicks(0, false)` runs with `every = 1` over ~1.4e9 powers and pushes each into an array, only to test `length < 2` → it hangs and runs out of memory while building the scale. The thinned `powerTicks(n)` path is bounded; only this probe is not. It could stop after two powers.
- evidence: read
- severity: low
- size: function
- cause: unthinned power enumeration used as an existence test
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
