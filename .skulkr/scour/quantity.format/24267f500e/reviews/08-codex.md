## Thai instant displays cannot read back their default localized output
- where: packages/quantity/src/kinds/time.ts:85 (instantKind.parse)
- scenario: Format a current timestamp with instant() in th-TH, then submit the displayed text without editing it. Formatting uses the locale's default Buddhist calendar, but localized parsing rejects that calendar and returns NaN. The display promises to read its own locale form.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: design
- cause: formatter and parser support different calendars
- confidence: sure

## An instant rendered with an offset can read back as the other occurrence of a repeated hour
- where: packages/quantity/src/kinds/time.ts:85 (instantKind.parse)
- scenario: In America/New_York, format 2026-11-01T06:30:00Z with en-US numeric year, month, day, hour and minute fields and timeZoneName 'shortOffset'. The text includes GMT-5. Submitting the same text uses the earlier GMT-4 occurrence, 05:30Z, even though the formatted offset uniquely identifies 06:30Z.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts, packages/quantity/src/kinds/instantParse.ts
- size: function
- cause: localized parser discards the displayed offset
- confidence: sure

## A digit in a unit name blocks parsing the next term's French thousands group
- where: packages/quantity/src/number.ts:172 (delocalized)
- scenario: parseNumber('2m2 1 300cm2', { m2: 10000, cm2: 1 }, 'fr-FR') returns NaN instead of 21300. The normalizer reads '2 1 300' as one malformed number run and leaves the valid '1 300' group intact. English fallback also leaves the spaces, so neither pass can read the compound.
- evidence: read
- severity: low
- fix:
- size: function
- cause: number normalization runs before identifying unit boundaries
- confidence: sure

## Replacing an infinity label preserves the old label's literal type
- where: packages/quantity/src/quantity.ts:27 (withInfinity)
- scenario: Store a display as { kind: 'duration', infinity: 'never' } as const and call withInfinity(display, 'unlimited'). The result's infinity property has type 'never' (the string literal) and can be passed to a function requiring that label, but the value passed at runtime is 'unlimited'.
- evidence: read
- severity: low
- fix:
- size: design
- cause: replacement returns the input's narrower type
- confidence: sure

## Adjacent compound terms fail when the first unit ends in a digit
- where: packages/quantity/src/number.ts:226 (compoundTermsOf)
- scenario: With { m2: 10000, cm2: 1 }, '2m2 3cm2' reads as 20003. Removing the space to enter '2m23cm2' rejects the input even though adjacent terms are supported and the units admit only one segmentation. The backward scan takes '23' as the entire second number and leaves '2m', which names no accepted unit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: greedy number scan consumes the preceding unit's final digit
- confidence: sure

## An instant's numbering system override breaks its own text round trip
- where: packages/quantity/src/kinds/time.ts:85 (instantKind.parse)
- scenario: In en-US, set instant fields to year, month and day with numberingSystem 'arab'. Formatting emits Arabic-Indic digits. Reading that text back returns NaN because the parser normalizes digits according to en-US, and its pattern also treats digits in the sample as nonnumeric.
- evidence: read
- severity: low
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: function
- cause: parser takes its digit mapping from the locale instead of the formatter's resolved numbering system
- confidence: sure

## Formatting with the browser default can re-enter locale detection through a custom display kind
- where: packages/quantity/src/localized.ts:9 (defaultLocale)
- scenario: A browser app replaces the built-in decimal formatter using registerDisplayKind and calls formatNumber(value) inside that formatter. The next default-locale presentation probes the replacement decimal formatter, which calls defaultLocale again before the first probe can populate the cache. The calls recurse until stack exhaustion. The probe catches exceptions, so callers can instead see a stall as the nested probes unwind and retry.
- evidence: read
- severity: medium
- fix: packages/quantity/src/fieldLocale.ts
- size: function
- cause: locale probing re-enters an unresolved cache entry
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

<!-- done: 7 findings, files read: 9 -->
