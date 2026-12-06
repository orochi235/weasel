## QuantityView.to converts from the tag's unit (or the system base) while the value is shown and parsed in the display's unit
- where: packages/quantity/src/view.ts:59 (QuantityView.to)
- scenario: `qty(3, unit('ft')).to('in', IMPERIAL_INCHES)`. The `unit` kind writes the number with `d.unit ?? ctx.unit` (measure.ts:63), and parses into it too (measure.ts:73), so the view reads "3ft". But `to` takes `from = unitScale(system, this.unit ?? system.base)`, and `this.unit` is only the tag's unit, so it converts 3 *in* to inches and returns "3in". It should return 36in. The same mismatch means `rescaled(accepts, from, to)` rebases an `accepts` table that converts into the display's unit as if it converted into the tag's unit.
- evidence: read
- severity: medium
- fix: packages/quantity/src/view.ts
- size: function
- cause: source unit taken from the tag only, not the display's `unit` the kind uses
- confidence: likely

## toneAt gives NaN a tone when `over` has zero width
- where: packages/quantity/src/tones.ts:85 (placeOf)
- scenario: `toneAt(rarityTones([5, 5]), NaN)`. `placeOf` takes the `max === min` branch, where `NaN < min` is false, so it returns `Infinity`. `bandIndexAt` then returns the last stop, and NaN comes back "legendary". The `Tones` doc and `toneAt` both say NaN has no tone. A zero-width range is easy to hit: `over` built from a data range where every value is equal.
- evidence: read
- severity: low
- size: line
- cause: degenerate-range branch skips the NaN check
- confidence: sure

## formatScoped throws a TypeError on empty scopes, where resolveScoped tolerates them
- where: packages/quantity/src/scope.ts:65 (formatScoped)
- scenario: `formatScoped(10, 'in', [])`. The non-null assertion `scopes[scopes.length - 1]!.system` throws "Cannot read properties of undefined", but `resolveScoped(v, [])` resolves against no system and returns. The inverse pair answers the empty case in two different ways, and the formatting side fails with an unexplained TypeError.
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

<!-- done: 3 findings, files read: 7 -->
