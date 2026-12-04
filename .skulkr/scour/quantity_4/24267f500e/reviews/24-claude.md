# Findings: quantity_4

## resolveScoped / formatScoped add a scope's offset to sizes, so grid spacing in an offset scope is wrong
- where: packages/quantity/src/scope.ts:54 (resolveScoped), packages/quantity/src/scope.ts:59 (formatScoped)
- scenario: a `UnitScope` whose `scale` is `{ factor: 2, offset: 5 }` (an inner frame whose origin sits 5 root units over). `resolveScoped(10, [root, inner])` returns 25. That is correct for a position, but the doc at scope.ts:82 says the result is what you pass "for a value that positions or sizes `id`". `packages/guides/src/grid/reading.ts:39` resolves grid *spacing* through it, so a 10-unit grid inside that scope gets lines 25 apart where it should be 20. `formatScoped` has the same problem in reverse: it subtracts the offset from a length it is given. `scaleBar.ts:74` (`lengthInRoot`) already treats a length as having no offset; these two functions answer the same question the other way, and there is no length variant to use instead.
- evidence: read
- severity: medium
- fix: packages/quantity/src/scope.ts, packages/guides/src/grid/reading.ts, packages/guides/src/rulers/ticks.ts (its `toRoot(1) - toRoot(0)` is the rounding-prone form scaleBar's comment warns against)
- size: function
- cause: affine point conversion used for lengths
- confidence: likely

## A value's unit is read two ways: resolveUnit trusts the tag, QuantityView.to trusts a `unit` display
- where: packages/quantity/src/units.ts:97 (resolveUnit); packages/quantity/src/view.ts:27 (shownUnit), packages/quantity/src/view.ts:71 (to)
- scenario: take `{ value: 3, unit: 'ft', display: unit('in') }`, or a value tagged `ft` shown with a fallback of `unit('in')`. The `unit` kind writes the value in the display's unit (`d.unit ?? ctx.unit`), so it reads as `3in`. `qty(q).to('mm', METRIC_AND_IMPERIAL)` converts from `in` and gives 76.2mm. `resolveUnit(q, system)` (and everything built on it: `resolveScoped`, `resolveAxes`) reads the tag and gives 3ft = 36in. One quantity, two base values.
- evidence: read
- severity: low
- fix: packages/quantity/src/units.ts, packages/quantity/src/view.ts
- size: design
- cause: no single answer to "which unit is this number in"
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
