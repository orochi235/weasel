# Findings: quantity_4

## QuantityView.to reads a value as base units when only its display names the unit
- where: packages/quantity/src/view.ts:66 (QuantityView.to)
- scenario: `qty(3, unit('ft')).to('mm', sys)` (or a tagged `{ value: 3, display: unit('ft') }`) where `sys` has base `in`. `text` shows `3ft`, since the unit kind writes `d.unit ?? ctx.unit` (kinds/measure.ts:63), but `to` takes `from` from `this.unit ?? system.base`, which reads only the tag. So 3 is converted as 3in → 76.2mm, where the shown `3ft` is 914.4mm. The display's unit, which decides the text, should decide the conversion too.
- evidence: read
- severity: medium
- size: function
- cause: unit source differs between format and convert
- confidence: likely

## QuantityView.to keeps the old unit's spoken names after converting
- where: packages/quantity/src/view.ts:70 (QuantityView.to, `shown`)
- scenario: a quantity with display `unit('in', { spoken: ['inch', 'inches'] })` goes through `.to('mm', sys)`. `shown` sets `unit: 'mm'` and rescales `accepts`, but copies `spoken`. `text` reads `25.4mm` while `spoken` reads "25.4 inches", because speakUnit uses `d.spoken` ahead of the catalog. `to` should drop `spoken` when the unit changes, or keep it only if the target unit is the same.
- evidence: read
- severity: medium
- size: line
- cause: unit-relative display field not reset
- confidence: likely

## Catalog spellings resolve in unit expressions but throw everywhere else
- where: packages/quantity/src/unitExpr.ts:194 (resolveValue); packages/quantity/src/units.ts:45 (unitScale)
- scenario: with `IMPERIAL_INCHES`, `resolveUnitExpr("5′ 3″", { unitSystem })` returns 63, because resolveValue widens the table with `withSpellings` (catalog.ts:73–74 gives `′ ' ’` for ft and `″ " ”` for in). But `resolveUnit({ value: 5, unit: '′' }, IMPERIAL_INCHES)`, `formatUnit(60, '′', …)`, `resolveScoped` and `QuantityView.to` all go through `unitScale` on the bare table and throw "unknown unit '′'". So whether a unit name is known depends on which entry point reads it. One lookup should answer this for every caller.
- evidence: read
- severity: medium
- fix: packages/quantity/src/units.ts, packages/quantity/src/unitExpr.ts
- size: function
- cause: two unit lookups, only one widened
- confidence: sure

## toneAt gives NaN a tone when the `over` range has zero width
- where: packages/quantity/src/tones.ts:85 (placeOf)
- scenario: `toneAt(rarityTones([5, 5]), NaN)`: `placeOf` returns `NaN < 5 ? -Infinity : Infinity` = Infinity, so bandIndexAt returns the last stop ("legendary") instead of `undefined`, against the doc's "NaN has no tone". It should return NaN through for NaN.
- evidence: read
- severity: low
- size: line
- cause: NaN not passed through degenerate branch
- confidence: sure

## formatScoped throws a TypeError on an empty scope list where resolveScoped tolerates it
- where: packages/quantity/src/scope.ts:69 (formatScoped)
- scenario: `formatScoped(10, 'in', [])` reads `scopes[-1]!.system` and throws "Cannot read properties of undefined". Its pair `resolveScoped(v, [])` uses `?.` and resolves the value as-is. scaleBar throws a clear message in the same situation. The two halves of one conversion answer an empty list in two different ways.
- evidence: read
- severity: low
- size: line
- cause: non-null assertion on possibly empty array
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
