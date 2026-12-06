# quantity_4 findings

## scaleBar labels a custom length with only three decimal places, so the label disagrees with the bar's `length` and `px`
- where: packages/quantity/src/scaleBar.ts:68 (scaleBar), LENGTH at :24
- scenario: an imperial ruler passes fractional-inch lengths, `scaleBar({ pxPerUnit, scopes: [{ system: IMPERIAL_INCHES }], lengths: [{ value: 1/16, unit: 'in' }, …] })`. When 1/16″ is chosen, no unit fills it (`length / u.factor < 1` for every unit), so `chosen` is `units[0]` (`in`) and the label is `present(0.0625, LENGTH)` with `maxPlaces: 3`, which gives `0.063in`. 1/32″ gives `0.031in`, and a length under 0.0005 of the smallest unit reads `0in`. Meanwhile `length` and `px` describe 0.0625 exactly. The default 1-2-5 lengths never go past three places, so only caller-supplied `lengths` reach this. The label should carry as many places as the chosen length needs, or the function should reject a length it can't label.
- evidence: read
- severity: low
- size: line
- cause: fixed 3-place display applied to arbitrary caller lengths
- confidence: sure

## Files read
packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 1 findings, files read: 7 -->
