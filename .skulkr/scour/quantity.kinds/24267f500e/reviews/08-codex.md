## A short currency marker shadows a longer accepted suffix
- where: packages/quantity/src/kinds/measure.ts:117 (parseCurrency)
- scenario: In en-CA, CAD accepts the local marker `$` and the en-US marker `CA$`. Typing `12 CA$` matches the shorter suffix first, leaves `12 CA` for the number parser and returns NaN. The accepted `CA$` marker should be stripped in full, yielding 12.
- evidence: read
- severity: low
- fix:
- size: line
- cause: suffix matching uses insertion order
- confidence: sure

## Fractional seconds change meaning when a compound duration uses min
- where: packages/quantity/src/kinds/measure.ts:220 (secondsTyped)
- scenario: In de-DE, `1m 1.005s` reads as 61.005 seconds. Changing the minute spelling to the accepted `min` bypasses the duration-specific decimal rule and sends `1min 1.005s` to the generic German number parser, where the dot groups thousands. It reads as 1065 seconds. Either minute spelling should preserve the fractional seconds.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fractional seconds pattern omits an accepted minute spelling
- confidence: sure

## A trailing decimal point makes an exponent count as Euler’s constant
- where: packages/quantity/src/kinds/proportion.ts:243 (fractionKind.parse)
- scenario: Typing `1.e3` into a fraction field configured with `of: 'e'` should read as 1000, as it does in a plain number field. The constant matcher accepts the `e` because a dot precedes it, removes it and returns `1.3 * Math.E`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: exponent detection requires a digit immediately before e
- confidence: sure

## Scientific multiplication syntax rejects a mantissa with a trailing decimal point
- where: packages/quantity/src/kinds/scientific.ts:53 (asENotation)
- scenario: A scientific field reads `1.e3` as 1000 but rejects `1. × 10^3` as NaN. The latter uses the same valid mantissa in the documented multiplication form and should produce 1000 too.
- evidence: read
- severity: low
- fix:
- size: line
- cause: multiplication pattern requires a digit at the end of the mantissa
- confidence: sure

## Files read

packages/quantity/src/kinds/measure.ts
packages/quantity/src/kinds/numeral.ts
packages/quantity/src/kinds/plain.ts
packages/quantity/src/kinds/proportion.ts
packages/quantity/src/kinds/scientific.ts

<!-- done: 4 findings, files read: 5 -->
