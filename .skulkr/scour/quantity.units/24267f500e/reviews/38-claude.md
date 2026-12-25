## A scale bar given a length that is whole in no unit is labeled in the largest unit it fills, as `1.04166666667ft` for 12.5in
- where: packages/quantity/src/scaleBar.ts:83 (scaleBar)
- scenario: `scaleBar({ pxPerUnit: 8, scopes: [{ system: IMPERIAL_INCHES }], lengths: [{ value: 12.5, unit: 'in' }] })`. 12.5 is a whole number of no unit, so `chosen` falls to `fills[0]`, the foot. `labelPlaces` then counts the places of 1.04166666667, so `label` is `1.04166666667ft` and `places` is 11. The length was written `12.5in` with one place, and `places` is documented as "as many as it is written with". `37.5in` likewise reads `1.04166666667yd`. Ruler ticks take the same unit and places. It should use a unit the count is short in (or the one the caller wrote).
- evidence: read
- severity: medium
- size: function
- cause: fallback picks the largest filled unit regardless of how its count writes
- confidence: sure

## `50percent` does not resolve against `percentOf`, though every other catalog name of a unit does resolve
- where: packages/quantity/src/unitExpr.ts:277 (resolveValue)
- scenario: `resolveUnitExpr('50 percent', { percentOf: 200 })` throws `50percent requires a UnitSystem`; with `unitSystem: IMPERIAL_INCHES` it throws `unknown unit 'percent'`. `50%` gives 100. The earlier ruling said `withSpellings` and `unitScale` don't accept `percent` or `degree` either, because `spellingsOf` omits names. That reason is wrong for this code: `withSpellings` (units.ts:57) uses `unitTexts`, which uses `keysOf` = `[u.name, ...spellingsOf(u)]` (catalog.ts:111, 213). So `5 inch`, `5 foot` and `90 degree` all resolve, and `50 percent` resolves as soon as the system carries a `%` unit. Only the `percentOf` path compares with the literal `'%'`, which also misses any alias registered for percent.
- evidence: read
- severity: low
- size: line
- cause: literal `'%'` comparison instead of a catalog lookup
- confidence: sure

## Home and End jump to ±Infinity when a bound is an open (infinite) one with no endless end
- where: packages/quantity/src/spin.ts:126 (finiteSpin)
- scenario: `spinKey('Home', 5, { step: 1, min: -Infinity, max: 10 })` returns `-Infinity`, and `canSpin` says true. The doc says Home and End go "to a bound, where there is one", and `min: undefined` returns null. `snapToStep` in the same file treats an infinite origin as "a range's open end", and only `endless` is meant to admit infinity as a value. The endless path does the same for its other end: `spinKey('End', 5, { step: 1, min: 0, max: Infinity, endless: 'min' })` returns Infinity. Both should return null.
- evidence: read
- severity: low
- size: function
- cause: infinite bound treated as a reachable value
- confidence: sure

## An infinity on the end that is not endless skips the bound when stepped back, only when the other end is endless
- where: packages/quantity/src/spin.ts:81 (spinKey)
- scenario: `spinKey('ArrowUp', -Infinity, { step: 1, min: 0, endless: 'max' })` returns 1: `toTrack` puts -Infinity on `min`, the step moves to 1, and the land-on-the-bound guard excludes `from === -Infinity` without asking whether that end is endless. Without `endless` the same call returns 0, as "a value already past a bound, stepped back toward it, lands on the bound first" promises. Mirrored, `spinKey('ArrowDown', Infinity, { step: 1, max: 10, endless: 'min' })` gives 9 rather than 10. There is no infinity stop on that end, so the ruling about counting from the stop does not cover it.
- evidence: read
- severity: low
- size: line
- cause: guard tests for infinity, not for an infinity the endless end allows
- confidence: sure

## A value resolved through a unit below 1 picks up binary noise that typing the same value does not
- where: packages/quantity/src/units.ts:106 (convertUnitValue)
- scenario: with `{ base: 'cm', units: { cm: 1, mm: 0.1 } }`, `resolveUnit({ value: 12, unit: 'mm' }, sys)` and `resolveUnitExpr('12mm', { unitSystem: sys })` give 1.2000000000000002, while `parseNumber('12mm', sys.units)` gives 1.2, because number.ts `scaled` divides by the reciprocal for a factor below 1. The two paths into base units answer one measure differently, so an equality check between a typed value and a resolved one fails.
- evidence: read
- fix: packages/quantity/src/units.ts, packages/quantity/src/number.ts
- severity: low
- size: function
- cause: decimal-safe scaling lives only in the number parser
- confidence: sure

## Sums in a unit expression keep binary noise that a compound typed value rounds off
- where: packages/quantity/src/unitExpr.ts:251 (combine)
- scenario: `resolveUnitExpr('0.1in 0.2in', { unitSystem: IMPERIAL_INCHES })` (or `0.1in + 0.2in`) returns 0.30000000000000004; `parseNumber('0.1in 0.2in', IMPERIAL_INCHES.units)` returns 0.3, since `compoundValue` adds with `addDecimals`. `add` and `sub` here use bare `+` and `-`, so the same compound text has two values depending on the entry point.
- evidence: read
- severity: low
- size: line
- cause: `addDecimals` not used in `combine`
- confidence: sure

## Converting a `bytes` view with `.to` shows the converted count as bytes
- where: packages/quantity/src/view.ts:66 (to)
- scenario: `qty(tag(5_000_000, bytes(), 'B')).to('MB', { base: 'B', units: { B: 1, MB: 1e6 } }).text`. `to` returns value 5 tagged `MB` and keeps the `bytes` display, whose `format` ignores the tag's unit, so the text is `5 B`, not the `5 MB` shown before converting. `duration`, `instant` and `relative` read the tag's unit, so they survive the same call. `to` promises "the same amount in `target`".
- evidence: read
- fix: packages/quantity/src/kinds/measure.ts
- severity: low
- size: function
- cause: `bytes` ignores the unit its value is tagged in
- confidence: likely

## A mirrored scope (`drawnAt` negative) gives a scale bar of negative pixels at the shortest length
- where: packages/quantity/src/scaleBar.ts:69 (scaleBar)
- scenario: a scope whose frame is drawn by a mirroring scale, `{ system: IMPERIAL_INCHES, drawnAt: -1 }`. `pxPerBase` takes `Math.abs` of `lengthInRoot` but not of the magnification, so `fit` is negative, no length fits, and the bar comes back as `0.001in` with a negative `px`. A flipped `scale` is already handled as a length; a flipped `drawnAt` should be too, or the field should be documented and typed as a size only.
- evidence: read
- severity: low
- size: line
- cause: sign dropped from one of two scale factors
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
