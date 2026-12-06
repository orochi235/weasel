## QuantityView.to converts from the `unit` display's unit, while resolveUnit reads the same tagged value in its tag's unit
- where: packages/quantity/src/view.ts:72 (QuantityView.to, via shownUnit at :28)
- scenario: `qty({ value: 1, unit: 'in', display: unit('mm') }).to('mm', S)` where `S` holds `in: 25.4, mm: 1`. `to` takes `source = shownUnit` = `'mm'`, so it returns 1 mm. But `Tagged.unit` is documented as "the unit `value` is measured in", and `resolveUnit` (units.ts:104) resolves the same quantity as 1 in = 25.4 mm. Two code paths read one tagged value as two different amounts: converting it through `to` and then resolving gives a result 25.4× smaller than resolving it directly. Either the tag decides the source unit everywhere, or the display's unit does everywhere.
- evidence: read (view.ts shownUnit/to; units.ts resolveUnit; quantity.ts Tagged doc; kinds/measure.ts writes `d.unit ?? ctx.unit`)
- severity: low
- fix: packages/quantity/src/view.ts, packages/quantity/src/units.ts
- size: function
- cause: source unit decided two ways
- confidence: likely

## Files read
packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 1 findings, files read: 7 -->
