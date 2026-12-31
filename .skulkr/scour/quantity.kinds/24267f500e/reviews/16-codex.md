## A replacement byte symbol works in a value tag but fails in typed input
- where: packages/quantity/src/kinds/measure.ts:257 (bytesKind.parse)
- scenario: Register `{ name: 'megabyte', symbol: 'Mo' }` through `registerUnit`. A byte quantity tagged `Mo` formats as megabytes because `bytesPer('Mo')` resolves the live catalog name, but `parseAs('2 Mo', bytes())` returns NaN instead of 2000000. The parser expands `MB` through the old catalog entry that still owns that key, so it never sees the replacement's symbol.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: byte suffix expansion uses fixed symbols instead of byte unit names
- confidence: sure

## An exponent inside a coefficient hides the Euler constant after it
- where: packages/quantity/src/kinds/proportion.ts:213 (parseConstantFraction)
- scenario: In a field using `fraction({ of: 'e' })`, type `1e-3 e/2` to enter one thousandth of Euler's constant divided by two. The reader finds the exponent's first `e`, fails to read the whole string as a decimal, then treats `-3 e/2` as the text after the constant and returns NaN. The same scientific coefficient works in `1e-3 π/2` under `fraction({ of: 'π' })`.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: first occurrence wins even inside a valid coefficient exponent
- confidence: sure

## A Turkish dotted capital I used as a constant breaks its own fraction round trip
- where: packages/quantity/src/kinds/proportion.ts:194 (constantIn)
- scenario: Use the documented custom constant form with `{ symbol: 'İ', value: 2, spoken: 'I' }`. A value of 1 displays as `İ/2`. Lowercasing turns `İ` into two code points, so parsing slices past both the original symbol and the slash and treats the remaining 2 as a coefficient. The displayed value parses as 4.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: offsets in lowercased text are reused in the original text
- confidence: sure

## Scientific notation rejects an explicit positive superscript exponent
- where: packages/quantity/src/kinds/scientific.ts:62 (takeExponent)
- scenario: Paste `1.23 × 10⁺⁶` into a scientific quantity field. The exponent reader leaves `⁺` attached to the base, so the base no longer ends in `10` and parsing returns NaN. The equivalent explicit sign is accepted as `1.23 × 10^+6`, and a superscript minus is also accepted.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: superscript sign handling recognizes only minus
- confidence: sure

## Files read

packages/quantity/src/kinds/measure.ts
packages/quantity/src/kinds/numeral.ts
packages/quantity/src/kinds/plain.ts
packages/quantity/src/kinds/proportion.ts
packages/quantity/src/kinds/scientific.ts

<!-- done: 4 findings, files read: 5 -->
