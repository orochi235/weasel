## scaleBar's label rounds a caller-given length to three places, so a 1/16″ bar reads `0.063in`
- where: packages/quantity/src/scaleBar.ts:25 (LENGTH), used at :67 (scaleBar)
- scenario: `scaleBar({ pxPerUnit: 2000, scopes: [{ system: IMPERIAL_INCHES }], lengths: [{ value: 0.0625, unit: 'in' }] })` → length 0.0625; no unit fills it, so `chosen` is `in` and the label is `present(0.0625, decimal({ maxPlaces: 3 }))` = `0.063in`, while the bar is 0.0625″ long. A 1/32″ bar reads `0.031in`, and any length under 0.0005 of the smallest unit reads `0in`. Ruler fractions are ordinary `lengths` for an imperial view. The defaults (1-2-5 down to 0.001) all fit three places, so only `lengths` reaches this. The label should state the length it measures: enough places for the length, or no cap for a caller-given length.
- evidence: read
- severity: low
- fix: packages/quantity/src/scaleBar.ts
- size: line
- cause: fixed place cap applied to caller lengths
- confidence: sure

## unitExpr reads `%` against `percentOf` but not `percent`, the catalog's name for the same unit
- where: packages/quantity/src/unitExpr.ts:208 (resolveValue)
- scenario: the unit catalog names the unit `percent`, with symbol `%` (catalog.ts:87). `resolveUnitExpr('50% + 1in', { unitSystem: IMPERIAL_INCHES, percentOf: 10 })` gives 6, but `resolveUnitExpr('50percent + 1in', …)` throws `unknown unit 'percent'`: only the exact text `%` goes to `percentOf`. Everywhere else, any spelling the catalog knows for a unit counts as that unit (`withSpellings`, `unitScale`). The check should compare the term's unit against every catalog spelling of `%`, not the literal `%`.
- evidence: read
- severity: low
- fix: packages/quantity/src/unitExpr.ts
- size: line
- cause: literal-spelling comparison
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
