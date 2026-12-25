## Instant formats using a non-Gregorian calendar cannot read their own text
- where: packages/quantity/src/kinds/time.ts:75 (instantKind)
- scenario: Format a modern UTC date with instant({ timeZone: 'UTC', fields: { dateStyle: 'medium' } }) and locale th-TH. Intl writes the Buddhist-calendar date, but parsing that same text returns NaN because the locale parser accepts only Gregorian and ISO calendars. InstantDisplay promises that its locale form reads back.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: design
- cause: formatter and reader support different calendars
- confidence: sure

## Instant parsing loses the displayed UTC offset during a fall-back transition
- where: packages/quantity/src/kinds/time.ts:83 (instantKind.parse)
- scenario: Format 2026-11-01T06:30:00Z in America/New_York with numeric date and time fields and timeZoneName: 'shortOffset'. The display reads 01:30 GMT-5, but the locale reader ignores the timeZoneName capture and resolves 01:30 to the earlier GMT-4 occurrence. The explicit offset should select the later occurrence.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts, packages/quantity/src/kinds/instantParse.ts
- size: function
- cause: displayed zone offset discarded during parsing
- confidence: sure

## Explicit date numbering systems format digits the instant reader cannot parse
- where: packages/quantity/src/kinds/time.ts:79 (instantKind.format)
- scenario: With locale en-US and instant({ timeZone: 'UTC', fields: { year: 'numeric', month: 'numeric', day: 'numeric', numberingSystem: 'arab' } }), format writes Arabic-Indic digits, but parse of that text returns NaN. The parser normalizes digits using the locale alone and misses the display's explicit numbering system.
- evidence: read
- severity: low
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: function
- cause: digit normalization ignores the formatter's options
- confidence: sure

## Swiss grouping can swallow the foot marker in an adjacent compound measurement
- where: packages/quantity/src/number.ts:172 (delocalized)
- scenario: With locale de-CH and { ft: 12, in: 1 }, parseNumber("5'300\"", units, 'de-CH') returns 5300 inches. The same input in en-US reads as 5 feet plus 300 inches, and grouping is also permitted inside terms. The Swiss parser consumes the accepted foot mark before unit matching has a chance to recognize the ambiguity.
- evidence: read
- severity: low
- size: function
- cause: grouping is normalized before compound units are recognized
- confidence: sure

## Decimal exponents work in a single measurement and fail in a compound measurement
- where: packages/quantity/src/number.ts:248 (termNumberEndingAt)
- scenario: With { mm: 1, cm: 10 }, parseNumber('1e3mm', units) reads 1000, but parseNumber('1e3mm 5cm', units) returns NaN. The documented compound syntax combines successive unit-suffixed numbers, yet its separate backwards scanner leaves the exponent marker and first digit behind.
- evidence: read
- severity: low
- size: function
- cause: separate numeric grammar for compound terms
- confidence: sure

## Ungrouped localized numbers do not read back through parseSignedNumber
- where: packages/quantity/src/number.ts:44 (parseSignedNumber)
- scenario: On a browser using de-DE, formatNumber(1.5, { useGrouping: false }) writes '1,5'. The documented inverse parseSignedNumber returns NaN even with grouping disabled. The helper uses JavaScript numeric syntax, so the documentation needs to state the locale and formatting constraints.
- evidence: read
- severity: low
- size: line
- cause: inverse claim omits locale-dependent digits and separators
- confidence: sure

## Scientific number formatting retains an ASCII minus in the exponent
- where: packages/quantity/src/number.ts:26 (numberTextIn)
- scenario: In en-US, formatNumber(0.001, { notation: 'scientific' }) returns '1E-3'. Its documented minus substitution only handles the mantissa sign because Intl labels the exponent sign exponentMinusSign. The same substitution should apply to the exponent.
- evidence: read
- severity: low
- size: line
- cause: exponentMinusSign omitted from sign substitution
- confidence: sure

## Retagging a class instance returns a plain object typed as the class
- where: packages/quantity/src/quantity.ts:57 (retag)
- scenario: Pass an instance of a measurement class with a numeric value and a prototype method to retag. The instance structurally satisfies Tagged, and Retagged<Q> promises Q, so a caller can invoke that method on the returned value. The spread drops the prototype and the call throws.
- evidence: read
- severity: medium
- size: design
- cause: spread result is asserted to preserve the full instance type
- confidence: sure

## Files read

packages/quantity/src/kinds/time.ts
packages/quantity/src/localized.ts
packages/quantity/src/memo.ts
packages/quantity/src/nextChange.ts
packages/quantity/src/number.ts
packages/quantity/src/pbt.fixture.ts
packages/quantity/src/places.ts
packages/quantity/src/present.ts
packages/quantity/src/quantity.ts

<!-- done: 8 findings, files read: 9 -->
