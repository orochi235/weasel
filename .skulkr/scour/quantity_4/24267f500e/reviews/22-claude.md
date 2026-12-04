# quantity_4 findings

## resolveScoped and formatScoped add a scope's offset to sizes, so a length in a scope whose `scale` has an offset comes out shifted
- where: packages/quantity/src/scope.ts:54 (resolveScoped), packages/quantity/src/scope.ts:59 (formatScoped)
- scenario: a scope `{ system: METRIC_MM, scale: { factor: 1/25.4, offset: 10 } }` (the type allows it; `UnitScope.scale` is a `UnitEntry`). `scopesOf`'s doc says its result is what `resolveScoped` takes "for a value that positions or sizes `id`", and guides' grid reading (`packages/guides/src/grid/reading.ts:39`) resolves grid *spacing* through `resolveScoped`. A 5mm spacing then resolves to 5/25.4 + 10 in, not 5/25.4 in, and `formatScoped` writes a width with the offset taken off. `scaleBar` answers the same question the other way: `lengthInRoot` multiplies factors only, and its comment says a length has no offset. So two places decide differently whether a scope offset applies to a length, and the scope module has no length path for callers that size things.
- evidence: read
- severity: low
- fix: packages/quantity/src/scope.ts, packages/guides/src/grid/reading.ts
- size: function
- cause: positions and lengths share one affine conversion
- confidence: likely

## formatUnit returns "NaN" for a fractional `places`, and throws a bare RangeError for a negative one
- where: packages/quantity/src/units.ts:131 (formatUnit)
- scenario: `formatUnit(1.234, 'in', IMPERIAL_INCHES, { places: 1.5 })`. `shiftedDecimal` builds `"1.234e1.5"`, `Number` of that is NaN, so the result is `'NaNin'`. With `places: -1`, `toFixed(-1)` throws an unlabeled `RangeError`. The value is never validated or rounded to an integer, even though `toFixed` would truncate it. Expected: places floored or validated with a `formatUnit:` message. The same reaches `formatScoped` and `formatAxes`.
- evidence: read
- severity: low
- size: line
- cause: unvalidated `places`
- confidence: sure

## resolveScoped accepts an empty scope chain that formatScoped and scaleBar refuse
- where: packages/quantity/src/scope.ts:55 (resolveScoped)
- scenario: `resolveScoped(5, [])` returns 5, and `resolveScoped({ value: 5 }, [])` returns 5. A tagged value fails only with resolveUnit's "requires a UnitSystem" message. `formatScoped(5, 'in', [])` and `scaleBar({ scopes: [] })` throw "scopes is empty; pass at least the root scope". So the same mistake gets refused on one path and silently passed on the other.
- evidence: read
- severity: low
- size: line
- cause: missing empty-chain guard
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
