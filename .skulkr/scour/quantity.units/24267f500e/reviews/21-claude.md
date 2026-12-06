## scaleBar's whole-number test uses an absolute 1e-9 tolerance against lengths rounded to 12 significant digits, so a long bar in a unit with a non-terminating factor is labeled in the wrong unit
- where: packages/quantity/src/scaleBar.ts:70 (scaleBar), with packages/quantity/src/scaleBar.ts:96 (longestNice)
- scenario: system `{ base: 'in', units: { in: 1, ft: 12, yd: 36, mm: 1/25.4 } }`, zoom where the fit is ~70in. longestNice picks 5000mm = `Number((5000 * 0.03937007874015748).toPrecision(12))` = 196.850393701 / … (relative error ~1e-12), so `length / factor` is 4999.99999999… and off by ~5e-9 from 5000. That is > 1e-9, so `whole` misses mm, and since no larger unit is whole either, `chosen = fills[0]` (the largest filling unit) and the label reads e.g. `1.929yd` instead of `5000mm`. The same holds for any ratio of roughly 2000 or more in a unit whose factor isn't a short decimal (mm in an inch system, pt = 1/72 in, deg in radians).
- evidence: read
- severity: low
- fix: packages/quantity/src/scaleBar.ts
- size: line
- cause: absolute tolerance vs relative rounding error
- confidence: likely

## spinKey from NaN returns NaN, and canSpin reports it spinnable, so an arrow key on an empty value never recovers
- where: packages/quantity/src/spin.ts:96 (finiteSpin `by`), packages/quantity/src/spin.ts:73 (canSpin)
- scenario: `spinKey('ArrowUp', NaN, { step: 1, min: 0, max: 10 })`: `NaN + 1` → `toFixed` → `'NaN'` → `Number` → NaN, and `clampToBounds` passes NaN through Math.min/max, so the result is NaN. `canSpin` then returns `true` because `NaN !== NaN`. A caller that disables the arrow on `canSpin` keeps it enabled, and pressing it leaves the value NaN forever. Expected: a key with a bound to start from (min, or max for down) or `null`, and `canSpin` false.
- evidence: read
- severity: low
- fix: packages/quantity/src/spin.ts
- size: function
- cause: NaN not handled in finiteSpin/canSpin
- confidence: likely

## Files read
packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 2 findings, files read: 7 -->
