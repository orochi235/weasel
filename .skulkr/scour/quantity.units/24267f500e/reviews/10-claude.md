# Findings: quantity_4

## `QuantityView.to` leaves the target unit out of a converted `accepts` table, so the converted value's own text no longer parses
- where: packages/quantity/src/view.ts:82 (QuantityView.to, `shown`)
- scenario: `qty(tag(3, unit('ft', { accepts: { ft: 1, in: 1 / 12 } }), 'ft')).to('m', SYSTEM)` where SYSTEM carries ft, in and m. The result shows `0.91m`, but its display's `accepts` is `rescaled(accepts)` = `{ ft: 0.3048, in: 0.0254 }`, with no `m` entry. `view.parse('2m')` goes to the `unit` kind's parse, which uses `d.accepts` (it falls back to `{ [name]: 1 }` only when `accepts` is absent), so `readNumber` finds no unit ending the text and returns NaN. The field rejects the unit it is showing. It should add `{ [target]: 1 }` to the rescaled table when the table lacks it. When `accepts` is absent, parsing works because of that fallback.
- evidence: read (view.ts `shown`/`rescaled`; kinds/measure.ts `unitKind.parse`; number.ts `readNumber`)
- severity: medium
- size: line
- cause: rescaled table not extended with the target unit
- confidence: likely

## `resolveScoped` and `formatScoped` handle an empty `scopes` differently
- where: packages/quantity/src/scope.ts:57 (resolveScoped)
- scenario: `resolveScoped(5, [])` returns 5. `resolveScoped({ value: 5, unit: 'mm' }, [])` throws the generic `resolveUnit: … requires a UnitSystem`. `formatScoped(5, 'mm', [])` throws `scopes is empty; pass at least the root scope`. `scaleBar` throws the same way. So the forgotten root scope is caught everywhere except `resolveScoped`, which passes a bare number through. `resolveScoped` should run the same empty check.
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
