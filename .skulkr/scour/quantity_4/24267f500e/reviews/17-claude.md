## parseUnitExpr reads e-notation as a unit named `e`, so `1e3mm` and `1e-7mm` fail where parseNumber reads them
- where: packages/quantity/src/unitExpr.ts:26 (TOKEN, tokenize)
- scenario: `resolveUnitExpr('1e3mm', { unitSystem: METRIC_MM })` lexes `1` with unit `e`, then `3mm`, joins them as a compound value and throws `unitExpr: unknown unit 'e' …`; `'1.5e-7in'` becomes `1.5e - 7in` and throws the same way, and a bare `'1e3'` throws "not a complete expression". `parseNumber` (number.ts `DECIMAL_NUMBER`, `/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i`) reads all of these, and `String(n)` writes e-notation for any value under 1e-6 or from 1e21 up, so an expression built from a formatted number breaks. The two parsers answer "what is a number literal" differently.
- evidence: read
- severity: low
- fix: packages/quantity/src/unitExpr.ts
- size: line
- cause: number pattern in TOKEN has no exponent
- confidence: sure

## parseUnitExpr throws on a trailing decimal point (`5.`, `5.ft`) that parseNumber accepts
- where: packages/quantity/src/unitExpr.ts:26 (TOKEN)
- scenario: `parseUnitExpr('5.')` or `parseUnitExpr('5.ft + 1in', IMPERIAL_INCHES)`: the number group `\d+(?:\.\d+)?` stops before the `.`, the unit class excludes `.`, and the next match fails, so it throws `unitExpr: cannot read '.'…`. `parseNumber` reads `5.` (its pattern is `\d+(?:\.\d*)?`), so the same text a person typed into a number field is accepted by one reader and refused by the other.
- evidence: read
- severity: low
- fix: packages/quantity/src/unitExpr.ts
- size: line
- cause: decimal pattern requires a digit after the dot
- confidence: sure

## A spin key on a step finer than 1e-20 rounds the sum to 0, since its places are capped at 20
- where: packages/quantity/src/spin.ts:93 (finiteSpin, `by`)
- scenario: `spinKey('ArrowUp', 1e-21, { step: 1e-21 })`: `decimalPlaces` caps at `MAX_DECIMAL_PLACES` (20), so `(2e-21).toFixed(20)` is `"0.00000000000000000000"` and the key returns 0 instead of 2e-21. `snapToStep` guards this exact case (its `writable` check falls back to the unrounded value); `finiteSpin` and `endlessTrack`'s `beside` do not, so the two paths round a too-fine step differently.
- evidence: read
- severity: low
- fix: packages/quantity/src/spin.ts
- size: line
- cause: toFixed at capped places without the writable check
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
