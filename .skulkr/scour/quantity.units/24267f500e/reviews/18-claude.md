## resolveScoped accepts an empty scope list that formatScoped and scaleBar reject
- where: packages/quantity/src/scope.ts:57 (resolveScoped)
- scenario: `resolveScoped({ value: 2, unit: 'ft' }, [])` → `resolveUnit(v, undefined)` throws the generic "requires a UnitSystem" message, and `resolveScoped(5, [])` returns 5 silently; `formatScoped(5, 'in', [])` throws "scopes is empty; pass at least the root scope". The same empty-scopes question gets two answers, and the read side doesn't name the real mistake.
- evidence: read
- severity: low
- size: line
- cause: missing empty-scopes guard
- confidence: sure

## scaleBar labels a caller's length shorter than half a thousandth of the smallest unit as "0"
- where: packages/quantity/src/scaleBar.ts:69 (scaleBar)
- scenario: `lengths: [{ value: 0.0004, unit: 'mm' }]` on METRIC_MM. `fills` is empty, so `chosen` falls back to `units[0]` (mm), and `LENGTH` (maxPlaces 3) writes 0.0004 as `0mm`. The bar has a nonzero length and a zero label. The default lengths never go below `SHORTEST` (0.001), so only a caller-supplied list reaches this.
- evidence: read
- severity: low
- size: line
- cause: fixed 3-place label format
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
