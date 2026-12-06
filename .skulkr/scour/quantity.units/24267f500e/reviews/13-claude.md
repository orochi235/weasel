# Findings: quantity_4

## A tagged quantity whose unit lives on its `unit` display resolves as base units, while `QuantityView.to` and its text read it in the display's unit
- where: packages/quantity/src/units.ts:107 (resolveUnit)
- scenario: `q = tag(3, unit('ft'))` (the `unit()` display's own doc: "With no name, the unit comes from the value's tag", so naming the unit on the display instead is the other supported shape). `qty(q).text` is `3ft` (unitKind writes `d.unit ?? ctx.unit` over the raw value), and `qty(q).to('in', IMPERIAL_INCHES).value` is 36, because `QuantityView.shownUnit` takes the display's unit first (view.ts:28). But `resolveUnit(q, IMPERIAL_INCHES)` and so `resolveScoped(q, …)` see `q.unit === undefined` and return 3, i.e. 3in. The same quantity is 3ft on screen and through `to()`, and 3in at every resolving API boundary. One definition of "the unit a quantity is in" should serve both.
- evidence: read
- severity: low
- fix: packages/quantity/src/units.ts, packages/quantity/src/view.ts
- size: function
- cause: unit-of-quantity answered in two places
- confidence: likely

## `scaleBar` judges "a whole number of this unit" with an absolute 1e-9 tolerance, so a large count of a non-power-of-ten unit fails it and the label falls to an awkward unit
- where: packages/quantity/src/scaleBar.ts:64 (scaleBar)
- scenario: `longestNice` stores the length rounded to 12 significant digits (`Number((n * factor).toPrecision(12))`, line 92), a relative error up to ~5e-12. `whole` then tests `Math.abs(length / u.factor - Math.round(length / u.factor)) < 1e-9`, an absolute bound, so for a count of a few hundred or more of a unit whose factor is not exact in binary (a pt-based system with `mm: 72/25.4`, `cm: 720/25.4`; any system with an inexact factor), the ratio misses by more than 1e-9 and the unit is rejected. `find` then moves on to a smaller unit, or `fills[0]`, the largest unit filling the bar, giving a label such as `196.85in` for a bar chosen as 500cm. The tolerance should be relative to the count (or the length compared at the same 12-digit precision it was written with).
- evidence: read
- severity: low
- size: line
- cause: absolute tolerance on a relative error
- confidence: likely

## `resolveScoped` adds every scope's offset even to a size, though `scopesOf` documents it for values that size a node
- where: packages/quantity/src/scope.ts:59 (resolveScoped), packages/quantity/src/scope.ts:85 (scopesOf doc)
- scenario: `scopesOf` says its result is "what resolveScoped takes for a value that positions or sizes `id`", and `UnitScope.scale` is a `UnitEntry`, which may carry an offset. With a scope `{ scale: { factor: 2, offset: 100 } }`, a width of `5` resolves through `toRoot` to `5 * 2 + 100 = 110` instead of 10. `scaleBar` already knows this ("A length has no offset", `lengthInRoot`, scaleBar.ts:74) and multiplies factors only, so the module answers "what is a length in root units" two ways and offers no length path for callers sizing a node.
- evidence: read
- severity: low
- fix: packages/quantity/src/scope.ts, packages/quantity/src/scaleBar.ts
- size: function
- cause: no length (offset-free) conversion beside the point one
- confidence: likely

## Files read
packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 3 findings, files read: 7 -->
