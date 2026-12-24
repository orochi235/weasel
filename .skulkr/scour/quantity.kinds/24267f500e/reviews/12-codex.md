## Durations cannot parse a day suffix even when the quantity is tagged in days
- where: packages/quantity/src/kinds/measure.ts:164 (DURATION_UNITS)
- scenario: A duration tagged `d` displays 1 as 24 hours, and typing `24h` returns 1 in the tagged unit. Typing `1d` or `1 day` returns NaN because the duration's accepted-unit table omits days, even though secondsPer recognizes both day spellings as time units.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: duration input and tagged-unit conversions use different unit tables
- confidence: sure

## Duration input reads meters as minutes
- where: packages/quantity/src/kinds/measure.ts:164 (DURATION_UNITS)
- scenario: Typing `2 meter` in a duration field returns 120 seconds. The parser expands `m` using the unit catalog, where it stands for meter. Duration expects `m` and its time spelling `min`, so a length unit should be rejected.
- evidence: read
- severity: medium
- fix: packages/quantity/src/number.ts, packages/quantity/src/units.ts
- size: design
- cause: duration shorthand expands through the general unit catalog
- confidence: sure

## Ordinal input accepts suffixes that disagree with the number
- where: packages/quantity/src/kinds/numeral.ts:93 (ordinalKind.parse)
- scenario: Typing `22th` in an English ordinal field returns 22 and displays `22nd`. The parser should reject the malformed ordinal. The formatter already has the ordinal rule that identifies the correct suffix.
- evidence: read
- severity: low
- fix:
- size: function
- cause: suffix removal without ordinal validation
- confidence: sure

## Named fraction input can join digits across the constant
- where: packages/quantity/src/kinds/proportion.ts:246 (fractionKind.parse)
- scenario: In a pi fraction field, typing `1π.5` returns 1.5π. The parser deletes the constant from the middle of the input and silently makes the two sides into a single decimal coefficient. The equivalent valid decimal coefficient is `1.5π`, and the malformed input should return NaN.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unanchored token deletion joins numeric fragments
- confidence: sure

## Multiplication-form scientific input rejects a trailing decimal marker
- where: packages/quantity/src/kinds/scientific.ts:53 (asENotation)
- scenario: Pasting `1. × 10^3` into an English scientific field returns NaN, while `1.e3` returns 1000. The scientific parser rewrites the multiplication form only when the mantissa ends in a digit, even though its number parser accepts a decimal marker with no following digits.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mantissa ends-in-digit requirement
- confidence: sure

## Files read

packages/quantity/src/kinds/measure.ts
packages/quantity/src/kinds/numeral.ts
packages/quantity/src/kinds/plain.ts
packages/quantity/src/kinds/proportion.ts
packages/quantity/src/kinds/scientific.ts

<!-- done: 5 findings, files read: 5 -->
