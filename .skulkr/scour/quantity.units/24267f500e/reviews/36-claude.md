## scaleBar draws the next shorter length when a round length fits `maxPx` exactly but the division rounds down
- where: packages/quantity/src/scaleBar.ts:72 (scaleBar), with the comparisons at :102 (longestFitting) and :118 (longestNice)
- scenario: `scaleBar({ pxPerUnit: 0.07, scopes: [{ system: METRIC_MM }] })` with the default `maxPx` of 140. `fit = 140 / 0.07` is 1999.9999999999998, so the 2 m candidate fails `candidate <= fit` and the bar is `1m`, 70 px long. 2000 mm × 0.07 is exactly 140 px, so it should be `2m` at 140 px. `lengths: [1000, 2000]` fails the same way. The bar is half the length it should be at that zoom, and the code already uses relative tolerances in the unit choice just below.
- evidence: read
- severity: low
- size: function
- cause: exact comparison against a rounded quotient
- confidence: sure

## Home and End move a value to an infinity no endless end allows when a bound is written as ±Infinity
- where: packages/quantity/src/spin.ts:126 (finiteSpin)
- scenario: `spinKey('Home', 5, { step: 1, min: -Infinity, max: 10 })` returns -Infinity, and `spinKey('End', 5, { step: 1, max: Infinity })` returns Infinity; `canSpin` says true for both. The doc says Home and End go "to a bound, where there is one", and only an `endless` end stands for infinity. The same open end written as `undefined` returns `null`, and elsewhere in the file (`snapToStep`'s origin, `spinKey`'s endless branches) an infinite bound is read as an open end. With `endless: 'max'` and `min: -Infinity`, Home also gives -Infinity at the end that is not endless.
- evidence: read
- severity: low
- size: function
- cause: `bounds.min ?? null` treats an infinite bound as a finite one
- confidence: sure

## scaleBar returns a negative pixel length and the shortest bar for a mirrored frame
- where: packages/quantity/src/scaleBar.ts:67 (scaleBar)
- scenario: a nested scope with `drawnAt: -1` (a frame drawn by a mirroring scale transform, which the `number` type accepts). `pxPerBase` takes `Math.abs` of the scopes' unit factor but not of the magnification, so it is negative, `fit` is negative, no length fits, and the result is a 0.001-unit bar with negative `px`. A mirrored frame's bar should be as long as the unmirrored one's.
- evidence: read
- severity: low
- fix: packages/quantity/src/scaleBar.ts, packages/quantity/src/scope.ts
- size: line
- cause: sign dropped for the unit factor but not for the magnification
- confidence: likely

## A percentage resolves with binary noise on ordinary values
- where: packages/quantity/src/unitExpr.ts:283 (resolveValue)
- scenario: `resolveUnitExpr('7%', { percentOf: 100 })` computes `(7 / 100) * 100` and returns 7.000000000000001, not 7. `'55%'` of 200 likewise gives 110.00000000000001. Multiplying before dividing (`value * percentOf / 100`) gives 7 and 110. The result is stored as a base-unit number, so it misses equality and snap checks against the true value.
- evidence: read
- severity: low
- size: line
- cause: divides by 100 before multiplying
- confidence: sure

## resolveUnit and parseNumber give different numbers for the same measure when a unit's factor is below 1
- where: packages/quantity/src/units.ts:106 (convertUnitValue)
- scenario: a centimeter-based system `{ base: 'cm', units: { cm: 1, mm: 0.1 } }`. `resolveUnit({ value: 3, unit: 'mm' }, system)` computes `3 * 0.1` and returns 0.30000000000000004, while `parseNumber('3mm', system.units)` returns 0.3, because `scaled` in number.ts divides by the reciprocal for a factor below 1. `resolveUnitExpr('3mm')` and `qty(...).to('cm', system).value` carry the same noise, so a typed value and a tagged one for the same length are not equal.
- evidence: read
- severity: low
- fix: packages/quantity/src/units.ts, packages/quantity/src/number.ts
- size: function
- cause: the decimal-safe scaling in number.ts is not shared with convertUnitValue
- confidence: sure

## A sum or compound value in resolveUnitExpr keeps binary noise that parseNumber removes
- where: packages/quantity/src/unitExpr.ts:256 (combine)
- scenario: `resolveUnitExpr('0.1in 0.2in', { unitSystem: IMPERIAL_INCHES })` and `'0.1in + 0.2in'` return 0.30000000000000004; `parseNumber('0.1in 0.2in', IMPERIAL_INCHES.units)` returns 0.3, because it sums its terms with `addDecimals`. `add` and `sub` here use a bare `+` and `-`, so the same compound text gives two numbers depending on which reader takes it.
- evidence: read
- severity: low
- size: function
- cause: `combine` does not use addDecimals
- confidence: sure

## A scope boundary with an offset adds it without the decimal rounding a unit's offset gets
- where: packages/quantity/src/scope.ts:37 (toRoot), and :56 (fromRoot)
- scenario: scopes `[{ system: IMPERIAL_INCHES }, { system: IMPERIAL_INCHES, scale: { factor: 1, offset: 0.1 } }]`. `resolveScoped(0.2, scopes)` returns 0.30000000000000004. The same affine entry used as a unit goes through `convertUnitValue`, which adds with `addDecimals` and gives 0.3. `fromRoot(0.3, scopes)` likewise returns 0.19999999999999998, not 0.2.
- evidence: read
- severity: low
- size: function
- cause: affine conversion reimplemented instead of using convertUnitValue
- confidence: sure

## An expression the parser accepts can be refused by the resolver as nested too deep
- where: packages/quantity/src/unitExpr.ts:227 (resolveNode)
- scenario: `1+1*(1+1*(1+1*(…)))` with 600 parentheses. The parser counts one level per parenthesis, so it parses. The resolver counts one level for the sum's right side and another for the product's right side, so each parenthesis costs two, and it throws "nests more than 1000 levels deep" on text that nests 600. The two are meant to hold the same limit ("the resolver holds it to the same one").
- evidence: read
- severity: low
- size: function
- cause: the parser and resolver count depth in different units
- confidence: sure

## Files read
packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/searchedChange.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 8 findings, files read: 8 -->
