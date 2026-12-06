## `QuantityView.to` leaves a converted `unit` display unable to read back its own text when `accepts` lacks the target unit
- where: packages/quantity/src/view.ts:80 (QuantityView.to, `shown`)
- scenario: `qty(tag(25, { kind: 'unit', unit: 'mm', accepts: { mm: 1, in: 25.4 } }, 'mm')).to('cm', METRIC_MM)`. The display becomes `unit: 'cm'` and `accepts` is rescaled to `{ mm: 0.1, in: 2.54 }` with no `cm` entry. `.text` is `2.5cm`, but `.parse('2.5cm')` goes through `unitKind.parse` → `parseNumberIn(text, d.accepts)`, which finds no unit ending the text and then reads `2.5cm` as a bare number → NaN. Before the conversion, the display's own unit was in `accepts`, so its text read back. It should still read back after conversion: the target unit should be added to the rescaled `accepts` at factor 1 when it isn't already there.
- evidence: read (view.ts `shown`/`rescaled`; kinds/measure.ts:72-75 `unitKind.parse`; number.ts:86-105 `readNumber`)
- severity: medium
- fix: packages/quantity/src/view.ts
- size: line
- cause: rescaled accepts table never gains the new display unit
- confidence: likely

## A spin step keeps the binary noise in `from`, so `spinKey` from a computed value never lands on the step grid
- where: packages/quantity/src/spin.ts:96 (finiteSpin, `by`)
- scenario: `spinKey('ArrowUp', 0.1 + 0.2, { step: 0.1 })`. Here `from` is `0.30000000000000004`, whose `decimalPlaces` is 17, so `places` is 17 and the sum is written to 17 places: the result is `0.4000000000000001`, not `0.4`. The doc says "a sum of steps is rounded to the places its operands carry, so `0.1 + 0.2` lands on `0.3`". That holds only when `from` is already clean. Any value that came from arithmetic (a drag, a unit conversion such as `QuantityView.to`) carries this float noise into every later step, and the noise shows in a field that writes up to 20 places. The rounding should use the step's places (or `snapToStep`) instead of `from`'s.
- evidence: read (places.ts `decimalPlaces` counts every digit `String(n)` writes, up to 20)
- severity: low
- fix: packages/quantity/src/spin.ts
- size: line
- cause: places taken from a noisy operand
- confidence: likely

## `parseUnitExpr` can't read exponent notation: `1e3mm` throws or resolves as unit `e`
- where: packages/quantity/src/unitExpr.ts:27 (TOKEN)
- scenario: `resolveUnitExpr('1e3mm', { unitSystem: METRIC_MM })`. The number pattern `\d+(?:\.\d+)?|\.\d+` stops at `e`, so the token is `1` with unit `e`. The next token is `3mm`, the pair is read as a compound value, and resolving throws `unknown unit 'e'`. `2.5e-3m` splits the same way. Elsewhere the package reads `1e3` as a typed amount (number.ts `readNumber` splits on `e`), so the same text parses in a field but not in an expression.
- evidence: read
- severity: low
- fix: packages/quantity/src/unitExpr.ts
- size: line
- cause: number token lacks an exponent part
- confidence: sure

## `formatUnit` writes a non-finite value as `Infinityin` / `NaNmm`
- where: packages/quantity/src/units.ts:136 (formatUnit)
- scenario: `formatUnit(Infinity, 'in', IMPERIAL_INCHES)` gives `'Infinityin'`, and `NaN` gives `'NaNin'`. `shiftedDecimal` and `roundWhole` pass non-finite values through, and `toFixed` writes `Infinity`/`NaN` with the unit glued on. `formatScoped` and `formatAxes` inherit this, so an endless bound (spin.ts lets a value reach ±Infinity) shown in a unit renders as junk text. It should write the infinity sign or the word, or reject the value.
- evidence: read
- severity: low
- fix: packages/quantity/src/units.ts
- size: function
- cause: no non-finite guard before toFixed
- confidence: sure

## Files read
packages/quantity/src/scaleBar.ts
packages/quantity/src/scope.ts
packages/quantity/src/spin.ts
packages/quantity/src/tones.ts
packages/quantity/src/unitExpr.ts
packages/quantity/src/units.ts
packages/quantity/src/view.ts

<!-- done: 4 findings, files read: 7 -->
