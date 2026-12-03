## `QuantityView.to` converts a bare number from the base unit even when its display names the unit it is shown in
- where: packages/quantity/src/view.ts:58 (QuantityView.to)
- scenario: `qty(3, unit('ft')).to('in', IMPERIAL_INCHES)`. Before the call the view reads `3ft`: the unit kind writes `d.unit ?? ctx.unit` (kinds/measure.ts:63), so the display's unit wins and parsing reads typed text in ft. `to` takes `from = unitScale(system, this.unit ?? system.base)`, and `this.unit` is only the tag (`unitOf`), so it treats the 3 as 3in. `shown()` then relabels the display as `in`, and the result reads `3in` where it should read `36in`. The same mismatch skews `rescaled(accepts, from, to)`: `accepts` converts into the display's unit, but it gets rescaled from the tag's unit. A tagged value whose display names a different unit is wrong the same way.
- evidence: read
- severity: medium
- fix: packages/quantity/src/view.ts
- size: function
- cause: source unit taken from the tag only, while presentation takes it from the display first
- confidence: sure

## `QuantityView.to` rescales a unit display's `accepts` but not its `tones`, so the converted value is colored against stops in the old unit
- where: packages/quantity/src/view.ts:64 (QuantityView.to, `shown`)
- scenario: take a temperature tagged `degC` whose display is `withTones(unit(), { stops: [{ from: 0, … }, { from: 25, data: { name: 'hot' } }] })`. Call `.to('degF', system)` on 30°C. The value becomes 86, but `shown()` copies `tones` (stops and `over`) unchanged, so `toneAt` places 86 against the °C thresholds. The tone, its spoken name and `data-tone` in the HTML all come out for 86°C rather than 30°C. A value just under a stop in °C, such as 20°C (68°F), takes the "hot" tone after conversion. `shown()` maps `accepts` through `from`/`to` but forgets the `tones` field added this week.
- evidence: read
- severity: medium
- fix: packages/quantity/src/view.ts
- size: function
- cause: display fields in the source unit are rescaled only for `accepts`
- confidence: likely

## `toneAt` gives NaN the top tone when `over` has zero width
- where: packages/quantity/src/tones.ts:83 (placeOf)
- scenario: `toneAt({ ...rarityTones([5, 5]) }, NaN)`. A degenerate range is what a data set of identical values produces. `placeOf` returns `value < min ? -Infinity : Infinity`. `NaN < 5` is false, so NaN maps to `Infinity` and gets the "legendary" tone. The documented behavior is "NaN has no tone" (undefined), which is what a non-degenerate `over` gives, since `(NaN - min) / …` stays NaN and `bandIndexAt` returns −1.
- evidence: read
- severity: low
- size: line
- cause: NaN not passed through before the degenerate-range comparison
- confidence: sure

## Unit spellings resolve in `resolveUnitExpr` but throw in `resolveUnit`, `formatUnit`, `scaleBar` lengths and `QuantityView.to`
- where: packages/quantity/src/units.ts:45 (unitScale)
- scenario: with `IMPERIAL_INCHES`, `resolveUnitExpr('5″', { unitSystem })` and `'5inch'` resolve to 5, because `resolveValue` reads the table through `withSpellings` (unitExpr.ts:186). But `resolveUnit({ value: 5, unit: '″' }, IMPERIAL_INCHES)`, `formatUnit(5, 'inch', IMPERIAL_INCHES)`, a `scaleBar` `lengths` entry tagged `'″'`, and `qty(tag(5, undefined, '″')).to('ft', IMPERIAL_INCHES)` all throw `unknown unit`. They go through `unitScale` on the bare table. The question "does this system carry this unit name" gets two answers.
- evidence: read
- severity: low
- fix: packages/quantity/src/units.ts, packages/quantity/src/unitExpr.ts
- size: function
- cause: spellings applied in one lookup path, not in `unitScale`
- confidence: sure

## `formatScoped` with an empty scope list throws a bare TypeError
- where: packages/quantity/src/scope.ts:67 (formatScoped)
- scenario: `formatScoped(10, 'in', [])`. `scopes[scopes.length - 1]!.system` reads `.system` of undefined and throws `TypeError: Cannot read properties of undefined`. `scaleBar` names the mistake for the same input ("scopes is empty; pass at least the root scope"), and `resolveScoped` throws a unit error for it.
- evidence: read
- severity: low
- size: line
- cause: non-null assertion on a possibly empty array
- confidence: sure

## Files read
packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 5 findings, files read: 7 -->
