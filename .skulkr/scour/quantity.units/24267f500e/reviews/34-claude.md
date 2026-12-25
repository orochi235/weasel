## QuantityView.to on a value with a `bytes` display shows the converted number as bytes
- where: packages/quantity/src/view.ts:67 (QuantityView.to)
- scenario: `qty(1_500_000, bytes()).to('MB', { base: 'B', units: { B: 1, kB: 1e3, MB: 1e6 } }).text`. `to` returns `{ value: 1.5, unit: 'MB' }` and keeps the `bytes` display. That kind treats every value as a byte count and never reads the tag's unit, so the text is `2 B`. It should still be `1.5 MB`, since `to` promises the same amount. `html`, `spoken` and `parse` are wrong the same way: typing `2 MB` into the converted view reads 2,000,000, not 2. `duration` and `instant` read `ctx.unit`, so they survive the same call.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/measure.ts, packages/quantity/src/view.ts
- size: function
- cause: `to` retags the value under a kind that ignores the tag's unit
- confidence: sure

## QuantityView.to converts an untagged duration from the system's base, not from the seconds it shows in
- where: packages/quantity/src/view.ts:68 (QuantityView.to)
- scenario: `qty(90, duration()).text` is `1:30`, since an untagged duration counts seconds. `.to('min', { base: 'ms', units: { ms: 1, s: 1000, min: 60000 } })` takes `shownUnit ?? system.base`, which is `ms`, so it converts 90 ms and the result shows `0:00`. The doc says it converts "from the unit the value shows in", so it should give 1.5 min, shown `1:30`. An untagged `instant` has the same fault, as its value is seconds too.
- evidence: read
- severity: low
- fix: packages/quantity/src/view.ts, packages/quantity/src/kinds/duration.ts, packages/quantity/src/kinds/time.ts
- size: function
- cause: a kind's own default unit is not consulted for the source unit
- confidence: sure

## resolveScoped adds a scope's offset to a size, though scopesOf offers it for values that size a node
- where: packages/quantity/src/scope.ts:69 (resolveScoped)
- scenario: scopes `[{ system: IMPERIAL_INCHES }, { system: METRIC_MM, scale: { factor: 1 / 25.4, offset: 100 } }]`, resolving a node's width of `{ value: 25.4, unit: 'mm' }`. `resolveScoped` goes through `toRoot`, which adds the offset, and answers 101 in where the width is 1 in. The doc of `scopesOf` names `resolveScoped` as what takes "a value that positions or sizes `id`". `lengthInRoot`'s own doc says a size has no offset, but nothing resolves a tagged size that way. `formatScoped` subtracts the offset from a size in the same way.
- evidence: read
- severity: medium
- size: design
- cause: positions and lengths share one resolver that always applies the offset
- confidence: sure

## A carried unit name ending in a digit swallows the first digit of the next term
- where: packages/quantity/src/unitExpr.ts:47 (carriedUnitAt)
- scenario: a system carrying `m`, `cm` and `m2`, with text `3m20cm`. The boundary test only refuses a following unit character, so `m2` followed by `0` counts as complete. The text parses as `3 m2 + 0 cm` and resolves silently to a wrong number instead of 3 m + 20 cm. `parseNumber` with the same table gives the digits to the next term's number and reads 3 m + 20 cm, so the two parsers disagree on the same text.
- evidence: read
- severity: low
- size: function
- cause: a digit after a digit-ended name is taken as a unit boundary
- confidence: sure

## resolveUnitExpr rejects expressions parseUnitExpr accepts, as it counts two levels per parenthesis
- where: packages/quantity/src/unitExpr.ts:206 (resolveNode)
- scenario: `1+1*(1+1*(1+1*(…)))` nested about 600 deep. The parser counts one level per parenthesis, so 600 is under `MAX_DEPTH` and it returns a tree. The resolver recurses once for the `add`'s right side and again for the `mul`'s right side, reaches depth 1200, and throws "nests more than 1000 levels deep". The comments say the resolver holds a stored expression to the same limit as the parser.
- evidence: read
- severity: low
- size: function
- cause: parser and resolver count depth in different units
- confidence: sure

## resolveUnit and parseNumber give different numbers for the same amount in a unit smaller than the base
- where: packages/quantity/src/units.ts:128 (convertUnitValue)
- scenario: base `cm` with `mm: 0.1`. `resolveUnit({ value: 12, unit: 'mm' }, system)` and `resolveUnitExpr('12mm', { unitSystem: system })` multiply by the factor and return 1.2000000000000002. `parseNumber('12mm', system.units)` divides by the reciprocal and returns 1.2. A typed value therefore never equals the same tagged value, and the resolved one shows its noise wherever it is written unrounded. `convertUnitValue` should scale as `scaled` in `number.ts` does.
- evidence: read
- severity: low
- fix: packages/quantity/src/units.ts, packages/quantity/src/number.ts
- size: function
- cause: two implementations of scaling by a factor, one of which avoids the rounding
- confidence: sure

## spinKey from an infinity past a bound skips that bound when the other end is endless
- where: packages/quantity/src/spin.ts:95 (spinKey)
- scenario: `spinKey('ArrowDown', Infinity, { step: 1, min: 0, max: 10, endless: 'min' })`. The max end is not endless, so `Infinity` is a value past the bound, and `toTrack` turns it into `max`. The step then gives 9, and the check that returns `max` first is skipped by `from !== Infinity`. The same call without `endless` returns 10, as the doc promises for "a value already past a bound, stepped back toward it". It is mirrored for `-Infinity` with `endless: 'max'` and a finite `min`: ArrowUp gives `min + step`.
- evidence: read
- severity: low
- size: line
- cause: the infinity exemption does not ask whether that end is endless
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

<!-- done: 7 findings, files read: 8 -->
