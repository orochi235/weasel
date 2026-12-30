## A replacement byte symbol works as a quantity tag but fails as typed input
- where: packages/quantity/src/kinds/measure.ts:257 (bytesKind.parse)
- scenario: Register megabyte with the symbol Mo using the catalog's replacement API. The tag Mo displays 2 MB for a value of 2, but typing 2 Mo in a bytes field returns NaN instead of 2,000,000 bytes. The parse table starts from MB, which still resolves to the old catalog entry because registering Mo shadows the name megabyte while leaving the old MB key in place. Alias expansion from MB therefore never sees Mo.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parsing expands aliases from legacy symbols instead of the live catalog names
- confidence: sure

## A custom fraction constant can consume the wrong part of the input after case folding
- where: packages/quantity/src/kinds/proportion.ts:192 (constantIn)
- scenario: With a custom constant whose symbol is İ and whose value is 2, typing İ3 under the documented coefficient-after-symbol syntax returns 2 instead of 6. Lowercasing İ yields two code units, so the match reports length 2 and the caller removes both the original symbol and the coefficient. Typing İ/3 similarly discards the slash and returns 6 instead of 2/3.
- evidence: read
- severity: low
- fix:
- size: function
- cause: case-folded offsets applied to original text
- confidence: sure

## Fractions counted in e reject a coefficient written in scientific notation
- where: packages/quantity/src/kinds/proportion.ts:209 (parseConstantFraction)
- scenario: With fraction({ of: 'e' }), type 1e-3e for 0.001 times Euler's number. The parser takes the exponent marker as the constant, cannot parse the entire string as a number, and rejects the remaining text around the first e. The coefficient parser already accepts 1e-3 when given that substring.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first constant match claims an exponent marker inside the coefficient
- confidence: sure

## Files read
packages/quantity/src/kinds/measure.ts
packages/quantity/src/kinds/numeral.ts
packages/quantity/src/kinds/plain.ts
packages/quantity/src/kinds/proportion.ts
packages/quantity/src/kinds/scientific.ts

<!-- done: 3 findings, files read: 5 -->
