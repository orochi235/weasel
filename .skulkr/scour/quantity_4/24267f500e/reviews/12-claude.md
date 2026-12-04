# quantity_4 findings

## `QuantityView.to` and `resolveUnit` disagree on what unit an untagged value with a `unit` display is in
- where: packages/quantity/src/view.ts:72 (QuantityView.to), packages/quantity/src/units.ts:104 (resolveUnit)
- scenario: `q = tag(3, { kind: 'unit', unit: 'ft' })` (no tag unit) in `IMPERIAL_INCHES`. `qty(q).text` shows `3ft`, and `qty(q).to('in', IMPERIAL_INCHES).value` is 36 because `to` converts from `shownUnit` (the display's `ft`). `resolveUnit(q, IMPERIAL_INCHES)` (and so `resolveScoped`, `resolveAxes`) answers 3, reading the untagged value as base inches. The same holds for `{ value: 3, unit: 'in', display: { kind: 'unit', unit: 'ft' } }`: `to` reads feet, `resolveUnit` reads inches. One quantity resolves to two different measures depending on which API reads it.
- evidence: read
- severity: medium
- fix: packages/quantity/src/view.ts, packages/quantity/src/units.ts
- size: function
- cause: "which unit a value is in" answered in two places
- confidence: likely

## `resolveScoped` accepts an empty scope list that `formatScoped` and `scaleBar` refuse
- where: packages/quantity/src/scope.ts:57 (resolveScoped)
- scenario: `resolveScoped(5, [])` returns 5 and `resolveScoped({ value: 1, unit: 'ft' }, [])` throws "resolveUnit: tagged value … requires a UnitSystem". `formatScoped(5, 'in', [])` and `scaleBar({ scopes: [] , …})` both throw "scopes is empty; pass at least the root scope". So the same caller mistake reads as a silent pass-through on one side of the round trip and a misleading error on the other. It should throw the same empty-scopes error.
- evidence: read
- severity: low
- size: line
- cause: missing empty-scopes guard
- confidence: sure

## Files read
packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 2 findings, files read: 7 -->
