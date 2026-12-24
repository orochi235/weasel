## Duration rounds decimal half ties down for some ordinary times
- where: packages/quantity/src/kinds/measure.ts:128 (hms)
- scenario: A stopwatch passes 1.005 seconds with a duration display set to two decimal places. The product 1.005 times 100 is slightly below 100.5, so the readout shows 0:01.00 and speech says one second. Rounding the displayed decimal half tie gives 0:01.01.
- evidence: read
- severity: low
- size: line
- cause: binary multiplication before decimal rounding
- confidence: sure

## Decimal speech uses the English minus word in French
- where: packages/quantity/src/kinds/plain.ts:24 (decimalKind.speak)
- scenario: A French decimal readout speaks −1.5 as “minus 1,5” instead of “moins 1,5”. Integer and compact speech have the same omission, as do other locale-aware kinds that call spokenSign without the locale.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/measure.ts, packages/quantity/src/kinds/numeral.ts, packages/quantity/src/kinds/proportion.ts, packages/quantity/src/kinds/scientific.ts, packages/quantity/src/present.ts
- size: function
- cause: speech paths omit the locale when expanding the minus sign
- confidence: sure

## Ordinal formatting skips suffixes for uppercase English locale tags
- where: packages/quantity/src/kinds/numeral.ts:89 (ordinalKind.format)
- scenario: Formatting 22 with the valid, case-insensitive BCP 47 tag EN-US yields 22 while en-US yields 22nd. Both tags identify English.
- evidence: read
- severity: low
- size: line
- cause: case-sensitive locale prefix check
- confidence: sure

## A unit display can reject its own formatted text when accepts lists only alternative units
- where: packages/quantity/src/kinds/measure.ts:72 (unitKind.parse)
- scenario: A millimeter field uses unit('mm', { accepts: { cm: 10 } }) to accept centimeters. It writes 12mm, but parsing that readout yields NaN because supplying accepts replaces the identity entry for mm. The README promises that every display parses its own text.
- evidence: read
- severity: medium
- size: line
- cause: custom input units replace the displayed unit
- confidence: sure

## Currency input silently drops a second amount
- where: packages/quantity/src/kinds/measure.ts:106 (currencyKind.parse)
- scenario: Pasting two amounts, "$12 $34", into a USD amount field yields 12. The field should reject a paste with two separate amounts instead of accepting a truncated value.
- evidence: read
- severity: medium
- fix: packages/quantity/src/number.ts
- size: function
- cause: currency parsing extracts the first numeric substring without validating the remaining input
- confidence: sure

## Diagonal fractions can backtrack quadratically on malformed pasted text
- where: packages/quantity/src/kinds/proportion.ts:177 (parseFraction)
- scenario: A fraction field receives a paste with a leading plus sign, a long run of spaces and a letter. Trimming preserves the internal spaces. The diagonal pattern tries splits of the same run across two whitespace repetitions when the optional whole part is absent, which can stall the field before it returns NaN.
- evidence: read
- severity: medium
- size: line
- cause: two whitespace repetitions separated by an optional digit run
- confidence: sure

## A fraction in units of e mistakes localized scientific notation for a constant expression
- where: packages/quantity/src/kinds/proportion.ts:238 (fractionKind.parse)
- scenario: An Arabic Egyptian user enters ١e٣ into a fraction field configured with fraction({ of: 'e' }). The parser removes the e, reads ١٣ as 13 and returns 13 times Euler's number. The same entry with Latin digits reads as 1000, the intended value in both cases.
- evidence: read
- severity: medium
- size: line
- cause: exponent detection happens before locale digits are normalized
- confidence: sure

## Zoom input rejects the native Turkish prefix percent sign
- where: packages/quantity/src/kinds/proportion.ts:377 (zoomKind.parse)
- scenario: With locale tr-TR, pasting %125 from a localized percentage readout into a zoom field returns NaN. A percent field in the same locale reads it as 1.25, and the zoom field reads 125% as 1.25.
- evidence: read
- severity: medium
- size: line
- cause: zoom duplicates percent parsing with suffix-only stripping
- confidence: sure

## Scientific MathML drops the sign of negative Arabic values
- where: packages/quantity/src/kinds/scientific.ts:86 (scientificKind.mathml)
- scenario: Formatting −0.0012 in ar-EG puts a bidi mark before the minus sign in the mantissa. The text preserves the minus. MathML fails the leading-minus test and then strips the minus from the numeric token, displaying positive 0.0012.
- evidence: read
- severity: medium
- size: line
- cause: sign detection assumes Intl puts the minus at the first character
- confidence: sure

## Byte readouts can stop at a unit whose displayed count is 1000
- where: packages/quantity/src/kinds/measure.ts:221 (byteScale)
- scenario: An inventory totals 999,999,999,500 bytes and requests six decimal places to retain storage granularity. The scaled number in GB is 999.9999995. The promotion check rounds its binary value down with toFixed, but Intl rounds its decimal representation up and shows 1,000 GB. The intended promotion is to 1 TB.
- evidence: read
- severity: low
- size: line
- cause: the promotion check and the formatter round ties differently
- confidence: sure

## Multiplier accepts two conflicting precision settings and silently ignores one
- where: packages/quantity/src/kinds/proportion.ts:304 (MultiplierDisplay)
- scenario: A caller combines a shared setting of three significant figures with a field setting of one decimal place in multiplier({ figures: 3, places: 1 }). Both settings typecheck, but the field renders 1.23× for 1.234 because places has no effect. The documented alternatives can be represented as mutually exclusive options.
- evidence: read
- severity: low
- size: design
- cause: the options type permits both precision variants together
- confidence: sure

## Files read

packages/quantity/src/kinds/measure.ts
packages/quantity/src/kinds/numeral.ts
packages/quantity/src/kinds/plain.ts
packages/quantity/src/kinds/proportion.ts
packages/quantity/src/kinds/scientific.ts

<!-- done: 11 findings, files read: 5 -->
