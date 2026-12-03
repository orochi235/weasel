# Findings: quantity_4

## `QuantityView.to` converts from the value's tag while the display's own `unit` is what is shown, so a display-unit value converts as base units
- where: packages/quantity/src/view.ts:62 (QuantityView.to)
- scenario: `qty(3, unit('ft')).to('in', IMPERIAL_INCHES)`. The view shows `3ft`, because the unit kind writes `d.unit ?? ctx.unit` (kinds/measure.ts:63), so the display's unit wins over the tag. But `to` reads `from = unitScale(system, this.unit ?? system.base)`, where `this.unit` is only the tag (`unitOf`). It takes the 3 as 3 base inches, returns value 3 tagged `in`, and rewrites the display's unit to `in`: the result shows `3in` where it should show `36in`. The same happens for a tagged value whose display names a different unit than its tag. `accepts` gets rescaled with the same wrong `from`, so typed text parses wrong after the conversion as well.
- evidence: read
- severity: medium
- fix: packages/quantity/src/view.ts
- size: function
- cause: source unit taken from the tag, not from the unit actually shown
- confidence: sure

## `QuantityView.to` leaves a display's `tones` in the old unit, so the converted value is colored against the wrong stops
- where: packages/quantity/src/view.ts:66 (QuantityView.to, `shown`)
- scenario: a display `withTones(unit('degC'), { stops: [{from: -100, …cold}, {from: 30, …hot}] })` on 20 degC, then `.to('degF', sys)`. The value becomes 68. `shown` copies `tones` unchanged (stop `from`s and `over` are in the value's own unit), so `toneOf` puts 68 in the "hot" band. 20 °C should stay "cold". The same applies to any unit change, such as mm to m, where every value lands in the first band. `rescaled` converts `accepts` but nothing converts `tones.stops[].from` or `tones.over`. Both features arrived in the same commit (6c931432ae).
- evidence: read
- severity: medium
- fix: packages/quantity/src/view.ts
- size: function
- cause: tones not rescaled alongside accepts
- confidence: sure

## `resolveUnit` and `unitScale` reject the catalog spellings that `resolveUnitExpr` and display parsing accept
- where: packages/quantity/src/units.ts:76 (resolveUnit), packages/quantity/src/unitExpr.ts:196 (resolveValue)
- scenario: `resolveUnitExpr('5″', { unitSystem: IMPERIAL_INCHES })` returns 5, because `resolveValue` widens the table with `withSpellings`. `resolveUnit({ value: 5, unit: '″' }, IMPERIAL_INCHES)` throws `unknown unit '″'`, and `scopes.ts` `resolveScoped` and `QuantityView.to` (which call `unitScale` directly) throw the same way. So one question, whether a unit name is known to a system, gets two answers depending on the entry point. A tag written with a symbol the catalog writes (`°` for `deg`) resolves through one API and throws through the other.
- evidence: read
- severity: low
- fix: packages/quantity/src/units.ts, packages/quantity/src/unitExpr.ts, packages/quantity/src/view.ts
- size: function
- cause: spelling widening applied in only one lookup path
- confidence: likely

## `formatScoped` throws an unhelpful TypeError on an empty scope list, where `resolveScoped` accepts it
- where: packages/quantity/src/scope.ts:69 (formatScoped)
- scenario: `formatScoped(10, 'in', [])` evaluates `scopes[-1]!.system` and throws `Cannot read properties of undefined`. `resolveScoped(v, [])` handles the same input: it resolves with no system and passes the value through, and `scaleBar` throws a descriptive message for it. The same input is answered differently by the sibling functions.
- evidence: read
- severity: low
- size: line
- cause: non-null assertion on a possibly empty array
- confidence: sure

## `scopesOf` loops forever on a cyclic parent chain
- where: packages/quantity/src/scope.ts:85 (scopesOf)
- scenario: a `ScopeTree` whose `parentOf` returns a cycle (a reparent caught mid-update, or a bad document) never terminates and pushes scopes without bound. It has no visited set or depth cap.
- evidence: read
- severity: low
- size: line
- cause: unguarded parent walk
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
