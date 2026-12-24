## Currency parsing can strip a short suffix before trying the complete currency marker

- where: packages/quantity/src/kinds/measure.ts:118 (parseCurrency)
- scenario: Parse `12 A$` with `currency('AUD')` in `en-AU`. The locale contributes `$` and the English-US fallback contributes `A$`. The suffix loop strips `$` first and returns NaN for `12 A` before it tries the complete marker, even though the parser accepts currency markers at either end.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: marker iteration favors insertion order over longest match
- confidence: likely

## An ordinal with the wrong suffix is accepted as valid input

- where: packages/quantity/src/kinds/numeral.ts:93 (ordinalKind.parse)
- scenario: In English, `parseAs('22th', ordinal())` returns 22 because the parser strips any of the four suffixes. The same display writes `22nd`, and malformed ordinal text should return NaN. A bare `22` can still be accepted.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: suffix stripping bypasses the ordinal rule
- confidence: sure

## A trailing decimal point prevents scientific power notation from parsing

- where: packages/quantity/src/kinds/scientific.ts:53 (asENotation)
- scenario: In English, `parseAs('1. × 10³', scientific())` returns NaN because the mantissa pattern requires its final character to be a digit. The equivalent `1.e3` already parses as 1000 through the same display.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: mantissa pattern is narrower than the number parser
- confidence: sure

## A fraction counted in e misreads a valid decimal exponent

- where: packages/quantity/src/kinds/proportion.ts:243 (fractionKind.parse)
- scenario: In English, `parseAs('1.e3', fraction({ of: 'e' }))` treats the letter as the constant because it follows a decimal point. Removing it leaves `1.3`, so the parser returns 1.3 times Euler's number. The number parser accepts `1.e3` as 1000, and this kind intends to preserve scientific exponents.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: exponent recognition assumes the mantissa ends in a digit
- confidence: sure

## Files read

packages/quantity/src/kinds/measure.ts
packages/quantity/src/kinds/numeral.ts
packages/quantity/src/kinds/plain.ts
packages/quantity/src/kinds/proportion.ts
packages/quantity/src/kinds/scientific.ts

<!-- done: 4 findings, files read: 5 -->
