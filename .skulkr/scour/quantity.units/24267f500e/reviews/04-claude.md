## `QuantityView.to` converts an untagged value from the base unit even when its `unit` display says it is in another unit
- where: packages/quantity/src/view.ts:59 (QuantityView.to)
- scenario: `qty(3, unit('ft')).to('in', IMPERIAL_INCHES)`. The `unit` kind labels the value in `d.unit ?? ctx.unit` without converting it (kinds/measure.ts:63), so before the call the view reads `3ft`. `to` takes `from = unitScale(system, this.unit ?? system.base)`, which is `in` here, so the value stays 3 and the result reads `3in`. It should read `36in`. The same happens for a value tagged in one unit whose own `unit` display names another: the text uses the display's unit, but `to` converts from the tag's unit. The unit `to` converts from should be the one the text shows the value in.
- evidence: read
- severity: medium
- size: function
- cause: the unit converted from is not the unit the display shows
- confidence: likely

## `QuantityView.to` leaves a display's `tones` stops in the old unit, so the converted value gets the wrong color
- where: packages/quantity/src/view.ts:63 (QuantityView.to, `shown`)
- scenario: a `unit` display in `degC` carrying `tones` with stops at 0, 15 and 25 (no `over`). The value 20 degC falls in the 15 band. `qty(tag(20, display, 'degC')).to('degF', sys)` gives the value 68, but `shown` rescales only `accepts`, so `toneAt` still compares 68 with the stops 0/15/25 and picks the top band: the wrong color and the wrong spoken name. Tones given as an `over` range have the same problem, because `over` is also written in the old unit. `shown` should carry `tones.stops[].from` (when there is no `over`) and `tones.over` through the same affine map it applies to `accepts`. tones.ts is new this week, and `to` was never updated for it.
- evidence: read
- severity: medium
- fix: packages/quantity/src/view.ts, packages/quantity/src/tones.ts
- size: function
- cause: value-valued display options not rescaled on unit change
- confidence: likely

## `parseUnitExpr` cannot read a unit whose name contains `/` or a digit, though `resolveUnit` accepts it
- where: packages/quantity/src/unitExpr.ts:26 (TOKEN)
- scenario: take a unit system with `km/h`, `m/s` or `m2` as keys. `resolveUnit({ value: 5, unit: 'km/h' }, sys)` resolves, but `resolveUnitExpr('5km/h', { unitSystem: sys })` tokenizes `5`, `km`, `/` and `h`, then throws "not a complete expression". `5m2` reads as `5m` followed by a bare `2` and throws the same error. The unit-name class excludes `/` and digits outright and never looks at the system's names, so one table's units resolve on one path and not the other.
- evidence: read
- severity: low
- size: function
- cause: unit lexing ignores the system's unit names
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
