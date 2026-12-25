## scaleBar relabels a caller's fractional length in a larger unit it does not divide into, as a long repeating decimal
- where: packages/quantity/src/scaleBar.ts:83 (scaleBar, `whole ?? fills[0]`)
- scenario: `scaleBar({ pxPerUnit: 5, scopes: [{ system: IMPERIAL_INCHES }], lengths: [{ value: 14.5, unit: 'in' }] })`. 14.5in is a whole number of no unit, so `chosen` falls to the largest unit it fills, `ft`. The count is 1.208333…, `labelPlaces` reads 11 places off it, and the label is `1.20833333333ft` with `unit: 'ft'`, `places: 11`. It should be `14.5in` with places for `14.5`: the docs promise a given length "as many [places] as it is written with". Any fractional length past 12in does this (`12.5in`, `30.25in`), and ruler ticks take the same `unit` and `places`. The unit the caller wrote is discarded by `spanOf` before the label is chosen.
- evidence: read
- severity: medium
- fix: packages/quantity/src/scaleBar.ts, packages/quantity/src/scaleBar.test.ts
- size: function
- cause: fallback unit is the largest filled, not the one the length was written in or writes shortest
- confidence: sure

## QuantityView.to rescales the value under a display that ignores the unit tag, so its text names a different amount
- where: packages/quantity/src/view.ts:69 (QuantityView.to)
- scenario: `qty(tag(1500, bytes(), 'B')).to('kB', { base: 'B', units: { B: 1, kB: 1000 } }).text`. `to` stores `{ value: 1.5, unit: 'kB', display: bytes }`, but the `bytes` kind formats its value as a byte count and never reads `ctx.unit`, so the text goes from `1.5 kB` to `2 B`. The doc promises "the same amount in `target`". `duration` does read the tag and stays right. `to` only adjusts `unit` displays, and nothing stops or corrects a conversion under a display with a fixed scale of its own.
- evidence: read
- severity: low
- fix: packages/quantity/src/view.ts, packages/quantity/src/kinds/measure.ts
- size: function
- cause: display kinds with a fixed scale ignore the tag that conversion changes
- confidence: likely

## A `%` term under any other catalog spelling ignores percentOf and throws
- where: packages/quantity/src/unitExpr.ts:274 (resolveValue)
- scenario: `resolveUnitExpr('50 percent', { percentOf: 100 })` throws `requires a UnitSystem`, and with `IMPERIAL_INCHES` it throws `unknown unit 'percent'`, while `50%` gives 50. The catalog lists `percent` as a text for `%`, and every other unit here resolves under any catalog spelling (`5 foot`, `5′`); a system that carries `%` itself even accepts `percent` through `withSpellings`. Only the `percentOf` path compares with the literal `'%'`.
- evidence: read
- severity: low
- size: line
- cause: literal `'%'` comparison bypasses catalog spellings
- confidence: sure

## Sums in resolveUnitExpr keep binary noise that the package's other unit sums remove
- where: packages/quantity/src/unitExpr.ts:237 (combine, `add` and `sub`)
- scenario: `resolveUnitExpr('0.1in 0.2in', { unitSystem: IMPERIAL_INCHES })` returns 0.30000000000000004, while `parseNumber('0.1in 0.2in', { in: 1 })` returns 0.3 for the same compound text, because `compoundValue` sums with `addDecimals` and `combine` uses a bare `+`. The same happens for `0.1in + 0.2in`, and `0.3in - 0.1in` gives 0.19999999999999998. The two readers of one compound measure store different numbers.
- evidence: read
- severity: low
- size: line
- cause: raw addition where `addDecimals` is the package's rule
- confidence: sure

## With only the low end endless, stepping down from Infinity skips the finite maximum
- where: packages/quantity/src/spin.ts:77 (spinKey)
- scenario: `spinKey('ArrowDown', Infinity, { step: 1, min: 0, max: 10, endless: 'min' })` returns 9; without `endless` the same call returns 10. Here Infinity is not a stop, just a value past the bound, so the "lands on the bound first" rule applies. `track.toTrack(Infinity)` turns it into `max` before `finiteSpin` sees it, and the later guard skips every `from === Infinity` without checking `endlessAt(endless, 1)`. The mirror case is wrong too: ArrowUp from -Infinity with `endless: 'max'` returns `min + step`. This differs from the ruled Page Down case, where Infinity is an endless stop one step past the bound.
- evidence: read
- severity: low
- size: line
- cause: infinity treated as a stop at an end that is not endless
- confidence: sure

## A negative `drawnAt` makes scaleBar return a negative pixel length and always pick the shortest bar
- where: packages/quantity/src/scaleBar.ts:67 (scaleBar)
- scenario: a mirrored inset declared as `{ system: IMPERIAL_INCHES, drawnAt: -1 }` under an inches root, `pxPerUnit: 10`. `pxPerBase` is -10 and `fit` is -14, so no length fits: the bar is 0.001in with `px: -0.01`, where the unmirrored frame gets `1ft` at 120 px. A reflected `scale` is already handled with `Math.abs(lengthInRoot(...))` on the same line, and the scene's snapshot check accepts any finite `drawnAt`.
- evidence: read
- severity: low
- size: line
- cause: magnitude taken of the scope scale but not of the magnification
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

<!-- done: 6 findings, files read: 8 -->
