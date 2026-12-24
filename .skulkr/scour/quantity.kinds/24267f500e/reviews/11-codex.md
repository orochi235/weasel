## Duration parsing accepts meters as minutes
- where: packages/quantity/src/kinds/measure.ts:164 (DURATION_UNITS)
- scenario: In a duration input, entering `2 meter` returns 120 seconds. The time abbreviation `m` is accepted as minutes, but the shared catalog also expands it to the length unit's name. A spelled-out length should be rejected.
- evidence: read
- severity: low
- fix: packages/quantity/src/number.ts
- size: function
- cause: duration shorthand participates in catalog alias expansion
- confidence: sure

## A fraction counted in e misreads scientific notation with a trailing decimal point
- where: packages/quantity/src/kinds/proportion.ts:243 (fractionKind.parse)
- scenario: In en-US, entering `1.e3` into `fraction({ of: 'e' })` returns 1.3 times Euler's number. The plain numeric parser accepts this exponent spelling as 1000, and the constant display should preserve that interpretation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exponent detection checks only for a digit immediately before e
- confidence: sure

## A multiplier can drop its custom suffix before matching it
- where: packages/quantity/src/kinds/proportion.ts:335 (multiplierKind.parse)
- scenario: `multiplier({ symbol: ' times ' })` formats 2.5 as `2.5 times `. Feeding that text back returns NaN. Parsing trims off the final space before checking the configured suffix and consequently leaves the word in the numeric input.
- evidence: read
- severity: low
- fix:
- size: function
- cause: input and configured suffix are normalized differently
- confidence: sure

## Scientific notation rejects a trailing decimal point before the multiplication sign
- where: packages/quantity/src/kinds/scientific.ts:53 (asENotation)
- scenario: In en-US, entering `2. × 10^3` with the decimal point left in place after editing the coefficient returns NaN. The equivalent `2.e3` parses as 2000 because the numeric grammar allows an empty fractional part.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the rewrite requires the mantissa to end in a digit
- confidence: sure

## Pasted superscript digits can stall scientific parsing
- where: packages/quantity/src/kinds/scientific.ts:52 (asENotation)
- scenario: Pasting a long run of superscript digits followed by a stray letter into a scientific input makes the suffix search scan the run again from each digit. Rejecting that paste should take linear time, but the failed end-anchor checks take quadratic time.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unanchored greedy suffix search retries every start position
- confidence: sure

## Files read

packages/quantity/src/kinds/measure.ts
packages/quantity/src/kinds/numeral.ts
packages/quantity/src/kinds/plain.ts
packages/quantity/src/kinds/proportion.ts
packages/quantity/src/kinds/scientific.ts

<!-- done: 5 findings, files read: 5 -->
