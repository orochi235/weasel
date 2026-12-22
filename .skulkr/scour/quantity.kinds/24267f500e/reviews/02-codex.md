## Currency parsing silently keeps only the first amount in a pasted expression
- where: packages/quantity/src/kinds/measure.ts:106 (currencyKind.parse)
- scenario: In an en-US USD amount field, paste "$12.50 + $4.25". The parser commits 12.50 because it extracts the first numeric run and discards the rest. A single-amount field should reject the extra amount instead of silently losing it.
- evidence: read
- severity: medium
- fix: packages/quantity/src/number.ts
- size: function
- cause: substring extraction without validating the surrounding text
- confidence: sure

## Duration formatting rounds a decimal half-second tie down at hundredth precision
- where: packages/quantity/src/kinds/measure.ts:130 (hms)
- scenario: Formatting 1.005 seconds with duration({ places: 2 }) gives 0:01.00 and speaks 1 second. The decimal tie should give 0:01.01 and speak 1.01 seconds, in line with quantity's decimal rounding.
- evidence: read
- severity: medium
- size: line
- cause: binary multiplication before rounding shifts the decimal midpoint
- confidence: sure

## Uppercase English locale tags suppress ordinal suffixes
- where: packages/quantity/src/kinds/numeral.ts:89 (ordinalKind.format)
- scenario: Present 22 with ordinal() and locale "EN-US". Intl formats the English number, but the case-sensitive language check returns "22" where the equivalent "en-US" produces "22nd".
- evidence: read
- severity: low
- size: line
- cause: case-sensitive check against a case-insensitive locale tag
- confidence: sure

## Fixed decimal and maximum-decimal options can contradict one another
- where: packages/quantity/src/kinds/plain.ts:8 (DecimalDisplay)
- scenario: decimal({ places: 2, maxPlaces: 1 }) typechecks and displays 1.25 with two decimal places, silently ignoring the supplied maximum. The type should require callers to choose fixed or maximum precision.
- evidence: read
- severity: low
- size: design
- cause: mutually exclusive precision options share one object shape
- confidence: sure

## A fraction in Euler's constant cannot read a localized scientific exponent
- where: packages/quantity/src/kinds/proportion.ts:238 (fractionKind.parse)
- scenario: In ar-EG, parseAs("١e٣", fraction({ of: "e" }), { locale: "ar-EG" }) should return 1000, just like ASCII "1e3". The constant matcher sees no ASCII digits around e and strips it, then the numeric reader converts the remaining "١٣" to 13 and scales it by Euler's constant.
- evidence: read
- severity: medium
- size: line
- cause: constant token detection runs before locale digit normalization
- confidence: sure

## Zoom rejects the Turkish format for a pasted percentage
- where: packages/quantity/src/kinds/proportion.ts:377 (zoomKind.parse)
- scenario: In tr-TR a percentage copied as "%150" reads as 1.5 through percent(), but the zoom field rejects the same value. Zoom only strips a trailing percent sign.
- evidence: read
- severity: medium
- size: line
- cause: zoom duplicates only part of the localized percent parser
- confidence: sure

## Percent parsing accepts a second percent sign on the opposite side
- where: packages/quantity/src/kinds/proportion.ts:50 (withoutPercentSign)
- scenario: An en-US percentage field accepts "%25%" as 0.25. Support for locales that put the sign before the digits should still allow only one sign, so the malformed input should return NaN.
- evidence: read
- severity: low
- size: line
- cause: independent prefix and suffix removal permits both
- confidence: sure

## Significant-figure and decimal-place multiplier options can contradict one another
- where: packages/quantity/src/kinds/proportion.ts:306 (MultiplierDisplay)
- scenario: multiplier({ places: 0, figures: 3 }) typechecks and displays 1.25× for 1.25, silently dropping the request for zero decimal places. The type should require one precision mode when a caller supplies precision.
- evidence: read
- severity: low
- size: design
- cause: mutually exclusive precision options share one object shape
- confidence: sure

## Diagonal fraction parsing can revisit the same whitespace quadratically
- where: packages/quantity/src/kinds/proportion.ts:177 (parseFraction)
- scenario: Paste a signed diagonal fraction with a long run of whitespace between its sign and superscript numerator. The grammar allows this space. When the paste ends in an invalid denominator, the two whitespace matches on either side of the absent whole part try splits of the same run and can stall the field. The reader should reject the paste in linear time as required by parse.long.pbt.test.ts.
- evidence: read
- severity: medium
- size: line
- cause: whitespace matchers flank an optional whole part
- confidence: sure

## Scientific MathML drops the minus sign in Arabic
- where: packages/quantity/src/kinds/scientific.ts:86 (scientificKind.mathml)
- scenario: Present -1200 in ar-EG using scientific(). Intl places an Arabic Letter Mark before the mantissa's minus sign. MathML tests whether the raw mantissa starts with a minus, finds the direction mark instead, and removes the minus from the digits anyway. The text stays negative while the MathML represents positive 1200.
- evidence: read
- severity: medium
- size: function
- cause: sign extraction assumes the first code point is the sign
- confidence: sure

## Uppercase duration units change the meaning of fractional seconds
- where: packages/quantity/src/kinds/measure.ts:198 (secondsTyped)
- scenario: In de-DE, the units parser reads "1m 0.005s" as 60.005 seconds, but typing "1M 0.005S" reads as 65 seconds. The lowercase-only special case misses uppercase units, which the fallback accepts case-insensitively after interpreting the period as a grouping separator. The spelling's case should leave the amount intact.
- evidence: read
- severity: medium
- size: line
- cause: the decimal-seconds path and the general unit parser use different casing rules
- confidence: sure

## Files read

packages/quantity/src/kinds/measure.ts
packages/quantity/src/kinds/numeral.ts
packages/quantity/src/kinds/plain.ts
packages/quantity/src/kinds/proportion.ts
packages/quantity/src/kinds/scientific.ts

<!-- done: 11 findings, files read: 5 -->
