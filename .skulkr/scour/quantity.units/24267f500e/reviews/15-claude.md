## QuantityView.to converts through the base unit, so an offset unit loses precision and a same-unit `to` changes the value
- where: packages/quantity/src/view.ts:72 (QuantityView.to, `convert`)
- scenario: a temperature system with base K and `degC: { factor: 1, offset: 273.15 }`; `qty(tag(0.1, unit(), 'degC')).to('degC', TEMP).value` is `(0.1 + 273.15 - 273.15) / 1` = `0.10000000000002274`, not `0.1`. Converting `degC → degF` loses the same ~1e-13 near zero. The value that gets stored (`toJSON`, `raw`) comes back dirty, and tones rescaled through the same `convert` drift with it. `rescaled` in the same file already composes the affine (`factor * from.factor / to.factor`, `(offset * from.factor + from.offset - to.offset) / to.factor`), which keeps a same-unit conversion exact. So the file answers the same conversion two ways.
- evidence: read (worked out the double arithmetic by hand)
- severity: low
- size: line
- cause: offset added and then removed again around a large base value
- confidence: sure

## resolveUnit reads a quantity's unit from its tag alone, while QuantityView.to reads it from the unit display first
- where: packages/quantity/src/units.ts:99 (resolveUnit)
- scenario: `q = tag(5, unit('ft'))`, which has no tag unit and shows `5ft`. `resolveUnit(q, IMPERIAL_INCHES)` (and so `resolveScoped(q, …)` and `resolveAxes`) gives 5 inches, but `qty(q).to('in', IMPERIAL_INCHES).value` gives 60, because `to` converts "from the unit the value shows in: its `unit` display's, else its tag's". The question "what unit is this quantity in" gets two different answers.
- evidence: read
- severity: low
- fix: packages/quantity/src/units.ts, packages/quantity/src/view.ts
- size: function
- cause: no shared "unit a quantity is measured in" query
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
