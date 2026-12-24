## Duration rounds ordinary decimal ties down
- where: packages/quantity/src/kinds/measure.ts:128 (hms)
- scenario: Display 1.005 seconds with duration({ places: 2 }). Multiplication produces 100.49999999999999, so both the clock and speech report 1.00 seconds instead of rounding the decimal tie to 1.01.
- evidence: read
- severity: medium
- size: line
- cause: binary multiplication before rounding a decimal tie
- confidence: sure

## Bytes can show 1,000 kB at the megabyte promotion boundary
- where: packages/quantity/src/kinds/measure.ts:233 (byteScale)
- scenario: Format 999,950 bytes with the default display. The scaled 999.95 rounds to 999.9 through toFixed in the promotion check, then Intl rounds it to 1,000 for display. The threshold policy calls for 1 MB once the displayed count reaches 1,000.
- evidence: read
- severity: medium
- size: line
- cause: promotion and display use different decimal rounding
- confidence: sure

## English ordinals lose their suffix with an uppercase locale tag
- where: packages/quantity/src/kinds/numeral.ts:89 (ordinalKind.format)
- scenario: Present 22 as an ordinal with locale EN-US. Intl accepts the case-insensitive tag as English, but the suffix check returns bare 22 instead of 22nd.
- evidence: read
- severity: low
- size: line
- cause: case-sensitive locale prefix check
- confidence: sure

## Compact notation can show an unscaled 1000 at its promotion boundary
- where: packages/quantity/src/kinds/plain.ts:75 (compactKind.format)
- scenario: With compact({ places: 1 }), 999.95 passes belowCompact because toFixed gives 999.9. The plain branch uses Intl and displays 1000.0, crossing the threshold without changing to 1.00K. Speech also chooses the plain branch.
- evidence: read
- severity: low
- fix: packages/quantity/src/number.ts
- size: line
- cause: threshold test and plain formatter use different decimal rounding
- confidence: sure

## Constant fractions multiply the whole part of a typed mixed number
- where: packages/quantity/src/kinds/proportion.ts:232 (fractionKind.parse)
- scenario: With fraction({ of: 'π' }), type 1 1/2π. The parser strips π and multiplies the entire mixed number by π, returning 1.5π. The option documentation explicitly identifies this spelling as 1 + ½π.
- evidence: read
- severity: medium
- size: function
- cause: constant removal loses which term the constant belongs to
- confidence: sure

## Fractions counted in e can reinterpret a valid exponent as Euler's constant
- where: packages/quantity/src/kinds/proportion.ts:238 (fractionKind.parse)
- scenario: With fraction({ of: 'e' }) in en-US, type 1.e3. The plain-number grammar accepts it as 1000, and this kind promises to preserve e in exponents. The left lookbehind sees a dot instead of a digit, so the parser strips e and returns 1.3 times Euler's constant. An ordinary localized exponent such as ١e٣ in ar-EG can fail too because matching precedes digit normalization.
- evidence: read
- severity: medium
- size: function
- cause: constant detection checks raw adjacent ASCII digits instead of numeric syntax
- confidence: sure

## Percent parsing accepts two percent signs on the same value
- where: packages/quantity/src/kinds/proportion.ts:45 (withoutPercentSign)
- scenario: Type %25% into a percent editor. The parser strips a leading and a trailing sign independently and commits 0.25. Neither supported placement writes both signs, so this malformed input should read as NaN.
- evidence: read
- severity: low
- size: line
- cause: independent removal of prefix and suffix percent signs
- confidence: sure

## Zoom rejects Turkish percentage input that percent accepts
- where: packages/quantity/src/kinds/proportion.ts:374 (zoomKind.parse)
- scenario: Paste %150 from a Turkish percent readout into a zoom editor configured for tr-TR. The percent display reads it as 1.5, but the zoom parser removes only a trailing percent sign and rejects it.
- evidence: read
- severity: medium
- size: line
- cause: zoom duplicates only the suffix case of percent parsing
- confidence: sure

## Scientific MathML drops negative mantissa signs in Arabic
- where: packages/quantity/src/kinds/scientific.ts:86 (scientificKind.mathml)
- scenario: Present −1230 with scientific() and locale ar-EG. Intl puts an Arabic Letter Mark before the minus, which split preserves. MathML tests for a minus at the first character and then removes the minus from the number, so the MathML shows a positive mantissa while the text and speech preserve the negative value.
- evidence: read
- severity: medium
- size: line
- cause: sign detection ignores the bidi mark that precedes it
- confidence: sure

## Scientific parsing rejects signed powers with an implicit mantissa
- where: packages/quantity/src/kinds/scientific.ts:51 (asENotation)
- scenario: Type −10³. The same parser accepts 10³ as 1000 and −1 × 10³ as −1000, but the optional mantissa group gives the leading minus nowhere to match when the coefficient is implicit, so −10³ returns NaN.
- evidence: read
- severity: low
- size: function
- cause: implicit coefficient branch cannot carry a sign
- confidence: sure

## Files read

packages/quantity/src/kinds/measure.ts
packages/quantity/src/kinds/numeral.ts
packages/quantity/src/kinds/plain.ts
packages/quantity/src/kinds/proportion.ts
packages/quantity/src/kinds/scientific.ts

<!-- done: 10 findings, files read: 5 -->
