## A registered unit without speech names reads its lookup key instead of its symbol
- where: packages/quantity/src/kinds/measure.ts:19 (speakUnit)
- scenario: Register `{ name: 'nautical-mile', symbol: 'nmi' }` and present 2 through `unit('nautical-mile')`. The same catalog entry produces visible `2nmi` but spoken `2 nautical-mile`, although the documented fallback when the entry supplies neither Intl nor spoken names is its symbol.
- evidence: read
- severity: low
- fix:
- size: line
- cause: lookup key passed as spoken fallback
- confidence: sure

## The public Roman numeral helper emits numerals for values outside its documented range
- where: packages/quantity/src/kinds/numeral.ts:26 (toRoman)
- scenario: A caller using `toRoman(value) ?? String(value)` for the documented fallback gets `I` for 0.5 and `MMMCMXCIX` for 3999.4. The range check runs on the rounded result, so the helper returns a numeral where its public contract says it returns undefined.
- evidence: read
- severity: low
- fix:
- size: line
- cause: range contract omits rounding before validation
- confidence: sure

## Committing a percentage at an exact tone boundary can select the lower tone
- where: packages/quantity/src/kinds/proportion.ts:38 (percentKind.parse)
- scenario: A `percent({ places: 2 })` readout with an absolute tone stop at 0.0057 shows `0.57%` at that stop. Committing the same text divides the already rounded double 0.57 by 100, which lands one representable value below 0.0057. The tone index then falls below the stop although the field still shows `0.57%`.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: binary division instead of decimal scaling
- confidence: sure

## A constant whose case fold expands can make a denominator read as a multiplier
- where: packages/quantity/src/kinds/proportion.ts:192 (constantIn)
- scenario: Use `fraction({ of: { symbol: 'İ', value: 2, spoken: 'I' } })` to show 1 as `İ/2`. The lowercase spelling of `İ` has two code units. The parser removes two code units from the original text, consuming the slash and interpreting `2` as a coefficient, so the displayed value reads as 4.
- evidence: read
- severity: low
- fix:
- size: function
- cause: case-folded offsets applied to original text
- confidence: sure

## Scientific notation rejects an explicitly positive superscript exponent
- where: packages/quantity/src/kinds/scientific.ts:58 (takeExponent)
- scenario: Pasting `2 × 10⁺³` into a scientific field yields NaN. The corresponding `2 × 10^+3` reads as 2000. The superscript path consumes superscript minus but leaves superscript plus attached to the base, so it fails the check for base 10.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing superscript plus handling
- confidence: sure

## A coefficient in exponent notation cannot be multiplied by the built-in e constant
- where: packages/quantity/src/kinds/proportion.ts:214 (parseConstantFraction)
- scenario: In a `fraction({ of: 'e' })` field, `1000e` reads as 1000 times Euler's number, and `1e3` reads as 1000. Typing `1e3e` to multiply that same coefficient by the constant returns NaN. The parser selects the first e, then treats `3e` as an unexpected suffix. The same problem affects `1e3e/2`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first exponent marker selected as the constant
- confidence: sure

## Files read

packages/quantity/src/kinds/measure.ts
packages/quantity/src/kinds/numeral.ts
packages/quantity/src/kinds/plain.ts
packages/quantity/src/kinds/proportion.ts
packages/quantity/src/kinds/scientific.ts

<!-- done: 6 findings, files read: 5 -->
