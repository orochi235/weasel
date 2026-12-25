## scaleBar labels a caller's fractional length in the largest unit it exceeds, not one it is written shortly in
- where: packages/quantity/src/scaleBar.ts:84 (scaleBar)
- scenario: `scaleBar({ pxPerUnit: 8, scopes: [{ system: IMPERIAL_INCHES }], lengths: [{ value: 14.5, unit: 'in' }] })`. 14.5 is a whole number of no unit, so `whole` is undefined and `fills[0]` picks `ft`. The count is 14.5/12, and `labelPlaces` gives it the places of its twelve-digit form, so the label is `1.20833333333ft` and `places` is 11. It should be `14.5in`: the option's doc says a given length takes as many places as it is written with. Any fractional inch length over a foot does this, and a ruler labeled with `bar.unit` and `bar.places` inherits it.
- evidence: read
- severity: medium
- fix: packages/quantity/src/scaleBar.ts, packages/quantity/src/scaleBar.test.ts
- size: function
- cause: fallback unit is the largest that fits, ignoring whether the count terminates there or which unit the caller wrote
- confidence: sure

## `percent` and other catalog texts for `%` do not resolve against `percentOf`
- where: packages/quantity/src/unitExpr.ts:279 (resolveValue)
- scenario: `resolveUnitExpr('50 percent', { percentOf: 200 })` throws "requires a UnitSystem", and with `IMPERIAL_INCHES` it throws "unknown unit 'percent'"; `50%` gives 100. The earlier ruling's reason does not hold for this code: it says `withSpellings` and `unitScale` read only `spellingsOf` and so refuse catalog names. `withSpellings` now calls `unitTexts` (packages/quantity/src/units.ts:55), which returns `keysOf(u)`, name included; commit 595b4b39d9 made that change on purpose ("accept a unit's catalog name wherever the unit is accepted"). So `2 foot`, `90 degree`, and `50 percent` against a system carrying `%` all resolve, and only the `percentOf` path compares with the literal `'%'`. An alias registered for `%` through `registerUnit` is refused there too.
- evidence: read
- severity: low
- fix: packages/quantity/src/unitExpr.ts, packages/quantity/src/unitExpr.test.ts
- size: line
- cause: literal `'%'` comparison instead of the catalog lookup every other unit gets
- confidence: sure

## A percentage of a whole number resolves with floating-point noise
- where: packages/quantity/src/unitExpr.ts:283 (resolveValue)
- scenario: `resolveUnitExpr('7%', { percentOf: 100 })` computes `(7 / 100) * 100`, which is 7.000000000000001; it should be 7. Multiplying before dividing, as `convertUnitValue` does, gives 7 exactly.
- evidence: read
- severity: low
- fix: packages/quantity/src/unitExpr.ts, packages/quantity/src/unitExpr.test.ts
- size: line
- cause: divides by 100 before multiplying
- confidence: sure

## Unit expressions add terms with a raw `+` where typed compound values add in decimal
- where: packages/quantity/src/unitExpr.ts:249 (combine)
- scenario: `resolveUnitExpr('0.1in 0.2in', { unitSystem: IMPERIAL_INCHES })` (or `0.1in + 0.2in`) is 0.30000000000000004, while `parseNumber('0.1in 0.2in', IMPERIAL_INCHES.units)` is 0.3. The same compound text gets two values. `compoundValue` in number.ts sums through `addDecimals`; `combine`'s `add` and `sub` do not.
- evidence: read
- severity: low
- fix: packages/quantity/src/unitExpr.ts, packages/quantity/src/unitExpr.test.ts
- size: line
- cause: `addDecimals` not used in `combine`
- confidence: sure

## A tagged value in a unit smaller than the base resolves to a different number than the same text typed
- where: packages/quantity/src/units.ts:106 (convertUnitValue)
- scenario: with `{ base: 'cm', units: { cm: 1, mm: 0.1 } }`, `resolveUnit({ value: 3, unit: 'mm' }, sys)` is `3 * 0.1` = 0.30000000000000004 and 12mm is 1.2000000000000002. `parseNumber('3mm', sys.units)` is 0.3 and `12mm` is 1.2, because number.ts's `scaled` divides by the reciprocal for a factor below 1. `resolveUnitExpr('3mm')` and `qty(...).to('cm', sys)` carry the noise too, so a value committed from a field does not equal the tag that names it.
- evidence: read
- severity: low
- fix: packages/quantity/src/units.ts, packages/quantity/src/number.ts, packages/quantity/src/units.test.ts
- size: function
- cause: two scaling rules, with the decimal-safe one private to number.ts
- confidence: sure

## Crossing a scope boundary with an offset adds binary noise that resolving the same unit does not
- where: packages/quantity/src/scope.ts:37 (toRoot), packages/quantity/src/scope.ts:57 (fromRoot)
- scenario: a Celsius scope nested in a kelvin one, `scale: { factor: 1, offset: 273.15 }`. `toRoot(0.2, scopes)` is `0.2 + 273.15` = 273.34999999999997, while `resolveUnit({ value: 0.2, unit: 'degC' }, kelvin)` is 273.35. `fromRoot` subtracts the offset raw in the same way, so a value taken out and back need not return as written. Both apply the same affine entry that `convertUnitValue` applies in decimal.
- evidence: read
- severity: low
- fix: packages/quantity/src/scope.ts, packages/quantity/src/scope.test.ts
- size: function
- cause: affine arithmetic reimplemented instead of calling `convertUnitValue`
- confidence: sure

## Home and End jump to infinity at an open end written as ±Infinity
- where: packages/quantity/src/spin.ts:125 (finiteSpin)
- scenario: `spinKey('Home', 5, { step: 1, min: -Infinity, max: 10 })` returns `-Infinity`, and `canSpin` answers true, though no `endless` makes infinity a value. It should return `null`, as it does with `min` left out: the doc says Home and End go "to a bound, where there is one", and this file elsewhere treats an infinite bound as an open end (`snapToStep`'s "a range's open end", the `Number.isFinite(min)` checks in `spinKey`). `End` with `max: Infinity` does the same, as does `Home` with `endless: 'max', min: -Infinity`.
- evidence: read
- severity: low
- fix: packages/quantity/src/spin.ts, packages/quantity/src/spin.test.ts
- size: line
- cause: `bounds.min ?? null` treats an infinite bound as a place to land
- confidence: likely

## formatUnit writes negatives with an ASCII hyphen where the `unit` display writes U+2212
- where: packages/quantity/src/units.ts:167 (formatUnit)
- scenario: `formatUnit(-60, 'ft', IMPERIAL_INCHES)` is `-5ft` and `formatUnit(-Infinity, …)` is `-∞`; `qty(tag(-5, unit('ft'))).text` is `−5ft` and an infinite one is `−∞`. The comment in `formatUnit` says an infinity is written "as the `unit` kind writes one", and the reference says the package's minus sign is `MINUS_SIGN`, so a `formatUnit` or `formatScoped` readout beside a `unit()` one shows two different signs. The existing tests in units.test.ts pin the hyphen.
- evidence: read
- severity: low
- fix: packages/quantity/src/units.ts, packages/quantity/src/units.test.ts, packages/quantity/src/unitConversions.test.ts
- size: line
- cause: `signed` not applied to the formatted text
- confidence: likely

## Files read
packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/searchedChange.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 8 findings, files read: 8 -->
