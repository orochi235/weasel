## `scaleBar` labels a given length in a larger unit it is not whole in, with up to twelve decimals
- where: packages/quantity/src/scaleBar.ts:77 (scaleBar)
- scenario: `scaleBar({ pxPerUnit: 5, scopes: [{ system: IMPERIAL_INCHES }], lengths: [{ value: 18.5, unit: 'in' }] })`. 18.5 is whole in no unit, so `whole` is undefined and `chosen` is `fills[0]`, the largest unit it fills: feet. The count is 1.541666666667, `labelPlaces` gives it 12 places, and the label is `1.541666666667ft`. It should be `18.5in`, as the caller wrote it (the options doc promises "as many as it is written with"). `rulerTicks` inherits the unit and places, so every ruler label reads that way too. The same happens to 12.5in, 13.25in, or 40.5in (yards).
- evidence: read
- severity: medium
- fix: packages/quantity/src/scaleBar.ts, packages/quantity/src/scaleBar.test.ts
- size: function
- cause: fallback picks the largest filled unit, not one the length is written short in
- confidence: sure

## `formatScoped` and `resolveScoped` leave binary noise at an offset boundary that `formatUnit` and `resolveUnit` cancel
- where: packages/quantity/src/scope.ts:58 (fromRoot); also packages/quantity/src/scope.ts:37 (toRoot)
- scenario: a Celsius scope inside a kelvin root, `{ system: { base: 'degC', units: { degC: 1 } }, scale: { factor: 1, offset: 273.15 } }`. `formatScoped(274.155, 'degC', scopes)` computes `274.155 - 273.15` = 1.0049999999999955 and writes `1degC`. The same conversion as a unit entry, `formatUnit(274.155, 'degC', system)`, writes `1.01degC` (pinned in unitConversions.test.ts). `fromRoot` and `toRoot` do raw float arithmetic, where the units path goes through `convertUnitValue` and its decimal add.
- evidence: read
- severity: low
- fix: packages/quantity/src/scope.ts, packages/quantity/src/units.ts
- size: function
- cause: scope conversion does not use convertUnitValue
- confidence: sure

## `End` or `Home` lands on infinity when a bound is given as infinite and no end is endless
- where: packages/quantity/src/spin.ts:126 (finiteSpin), packages/quantity/src/spin.ts:14 (clampToBounds)
- scenario: `spinKey('End', 5, { step: 1, min: 0, max: Infinity })` returns `Infinity`, and `spinKey('Home', 5, { step: 1, min: -Infinity })` returns `-Infinity`; `canSpin` says true for both. `endless` is unset, so infinity is not a value this range allows, and an open end has no bound to go to: the answer should be `null`, as with `max` left out. The file treats an infinite bound as an open end elsewhere (`snapToStep`: "An infinite origin, a range's open end"; `spinKey`'s `!Number.isFinite(max)`). Once there, ArrowDown stays at Infinity. With `endless: 'min'` and `max: Infinity`, `End` does the same.
- evidence: read
- severity: low
- size: function
- cause: infinite bound treated as a reachable bound rather than an open end
- confidence: sure

## A given `lengths` entry that fits exactly is refused over binary rounding, where a default length is not
- where: packages/quantity/src/scaleBar.ts:102 (longestFitting)
- scenario: scopes `[{ system: { base: 'm', units: { m: 1, dm: 0.1 } } }]`, `pxPerUnit: 100`, `maxPx: 30`, `lengths` of 1, 2 and 3 dm. 3 dm resolves to `3 * 0.1` = 0.30000000000000004 and `fit` is 0.3, so `l <= fit` is false and the bar is 2 dm, 20 px. It should be 3 dm at 30 px. `longestNice` rounds its candidate to twelve digits for exactly this case (the test "includes round lengths at an exact decimal fit"); the caller's lengths get no such treatment.
- evidence: read
- severity: low
- fix: packages/quantity/src/scaleBar.ts
- size: function
- cause: exact float compare on one of two paths
- confidence: sure

## A negative `drawnAt` gives `scaleBar` a negative pixel length and always the shortest bar
- where: packages/quantity/src/scaleBar.ts:67 (scaleBar)
- scenario: an inset drawn mirrored, `{ system: IMPERIAL_INCHES, drawnAt: -1 }`, at `pxPerUnit: 10`. `pxPerBase` takes the absolute value of `lengthInRoot` but not of `magnification`, so it is -10 and `fit` is -14. Every nice length is skipped, and the result is `length: 0.001`, `px: -0.01`, `label: '0.001in'`, where the unmirrored frame gives `1ft` at 120 px. A reflected `scale: -1` scope is handled and tested; a reflected `drawnAt`, which the type and the scene's snapshot check both accept, is not. If a negative is not meant, the field should say a mirror is not part of it.
- evidence: read
- severity: low
- fix: packages/quantity/src/scaleBar.ts, packages/quantity/src/scope.ts
- size: line
- cause: magnification's sign not dropped when measuring a length
- confidence: sure

## `resolveUnit` and `QuantityView.to` give 1.2000000000000002 where typed text of the same measure gives 1.2
- where: packages/quantity/src/units.ts:125 (convertUnitValue)
- scenario: a system `{ base: 'cm', units: { cm: 1, mm: 0.1 } }`. `resolveUnit({ value: 12, unit: 'mm' }, system)`, `resolveUnitExpr('12mm', { unitSystem: system })` and `qty(tag(12, unit(), 'mm')).to('cm', system).value` all compute `12 * 0.1 / 1` = 1.2000000000000002. `parseNumber('12mm', system.units)` divides by the reciprocal (`scaled` in number.ts, whose comment names this very case) and gives 1.2. A field that parses and a caller that resolves store different numbers for one measure, and equality or a snapped-value check between them fails.
- evidence: read
- severity: low
- fix: packages/quantity/src/units.ts, packages/quantity/src/number.ts
- size: function
- cause: two implementations of scaling by a factor below 1
- confidence: sure

## A compound measure sums with binary noise in `resolveUnitExpr` and without it in `parseNumber`
- where: packages/quantity/src/unitExpr.ts:246 (combine)
- scenario: `resolveUnitExpr('0.1in 0.2in', { unitSystem: IMPERIAL_INCHES })` (and `'0.1in + 0.2in'`) returns 0.30000000000000004; `parseNumber('0.1in 0.2in', IMPERIAL_INCHES.units)` returns 0.3, since `compoundValue` adds through `addDecimals`. `combine`'s `add` and `sub` use plain `+` and `-`, though `addDecimals` is exported from units.ts for this.
- evidence: read
- severity: low
- fix: packages/quantity/src/unitExpr.ts
- size: line
- cause: addDecimals not used in expression arithmetic
- confidence: sure

## Files read
packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/searchedChange.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 7 findings, files read: 8 -->
