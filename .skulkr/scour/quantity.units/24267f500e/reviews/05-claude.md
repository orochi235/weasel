## QuantityView.to() converts the value but leaves the display's `tones` in the old unit, so the converted value is colored against thresholds in the wrong unit
- where: packages/quantity/src/view.ts:69 (QuantityView.to, `shown`)
- scenario: a temperature `{ value: 10, unit: 'degC', display: withTones(unit('degC'), { stops: [{from:-Infinity…}, {from: 0, cold}, {from: 30, hot}] }) }` → `qty(q).to('degF', sys)` gives value 50 with the same `tones` → `toneOf`/`.tone`/`.html` put 50 in the `hot` band (≥ 30) although it is 10 °C. The same holds for `tones.over` (a `[min, max]` in the old unit) and for an inches→mm conversion (values grow 25.4×, so every value lands in the last band). `shown` rescales `accepts` and renames `unit` but never maps `tones.stops[].from` / `tones.over` through `from`→`to`, as it does for `accepts`.
- evidence: read
- severity: medium
- fix: packages/quantity/src/view.ts
- size: function
- cause: tones thresholds not converted with the value
- confidence: sure

## formatUnit rounds halves on the binary value, so it disagrees with the `unit` display kind on everyday decimals
- where: packages/quantity/src/units.ts:107 (formatUnit)
- scenario: `formatUnit(1.005, 'mm', METRIC_MM)` → `display.toFixed(2)` is `"1.00"` → `"1mm"` (1.005 is stored as 1.00499…), while `qty({ value: 1.005, unit: 'mm' }, unit('mm')).text` goes through `Intl.NumberFormat` (`numberPart`, `maximumFractionDigits: 2`), which rounds the shortest decimal `1.005` to `1.01`. Likewise 2.675 → `2.67` vs `2.68`. `formatScoped` and `formatAxes` inherit it. The package rounds decimal halves away from zero elsewhere on purpose (`snapToStep`, `spinKey`), so the same value shows two different readings depending on the path that formats it.
- evidence: read
- severity: low
- fix: packages/quantity/src/units.ts
- size: line
- cause: toFixed on binary value, second rounding rule
- confidence: likely

## toneAt gives NaN the top tone when `over` is a zero-width range
- where: packages/quantity/src/tones.ts:85 (placeOf)
- scenario: `toneAt({ over: [5, 5], stops: rarityTones().stops }, NaN)` → `placeOf` sees `max === min`, `NaN < min` is false, returns `Infinity` → `bandIndexAt` gets a number, not NaN, and returns the last stop (`legendary`). The interface doc and `toneAt`'s own doc say NaN has no tone (`undefined`). A zero-width `over` happens whenever a consumer derives it from data with one distinct value (e.g. `[min(xs), max(xs)]`).
- evidence: read
- severity: low
- size: line
- cause: NaN not passed through the degenerate-range branch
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
