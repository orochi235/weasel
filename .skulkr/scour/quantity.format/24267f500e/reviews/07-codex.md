## Thai instant text cannot be read back by the display that wrote it
- where: packages/quantity/src/kinds/time.ts:85 (instantKind.parse)
- scenario: Present a November 2026 instant with instant({ timeZone: 'UTC' }) in th-TH, then pass its text to parseAs with the same display and locale. Formatting uses the locale's Buddhist calendar, while localized instant parsing rejects calendars other than gregory and iso8601, returning NaN for the display's own text.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: design
- cause: formatter and parser support different calendars
- confidence: sure

## Instant parsing loses the offset printed on a repeated local time
- where: packages/quantity/src/kinds/time.ts:85 (instantKind.parse)
- scenario: Format 2026-11-01T06:30:00Z in en-US with timeZone America/New_York and numeric year, month, day, hour, minute and timeZoneName 'short'. The result identifies the second 1:30 AM as EST. Reading it back discards EST and resolves the wall time as the first 1:30 AM, at 05:30Z. The written zone distinguishes the two occurrences.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts, packages/quantity/src/kinds/instantZone.ts
- size: design
- cause: displayed zone discarded while parsing
- confidence: sure

## ISO instant parsing accepts a nonexistent local time during a spring-forward gap
- where: packages/quantity/src/kinds/time.ts:85 (instantKind.parse)
- scenario: Parse '2026-03-08 02:30' under instant({ iso: 'minute', timeZone: 'America/New_York' }). The requested wall time never occurs. The offset iteration returns 06:30Z, which the same display writes as 01:30. An input naming no instant should fail to parse.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantZone.ts
- size: function
- cause: resolved instant is never checked against the requested wall time
- confidence: sure

## Instant parsing treats invalid ISO offset minutes as a valid offset
- where: packages/quantity/src/kinds/time.ts:85 (instantKind.parse)
- scenario: A user enters '2026-11-26T14:32+05:60' into an instant field. The parser adds 5 hours and 60 minutes, returning 08:32Z as though the user wrote +06:00. ISO offset minutes must be below 60, so the field should reject the text.
- evidence: read
- severity: low
- fix: packages/quantity/src/kinds/instantParse.ts
- size: line
- cause: numeric UTC offset fields are unchecked
- confidence: sure

## formatNumber leaves an ASCII hyphen in a scientific exponent
- where: packages/quantity/src/number.ts:23 (numberTextIn)
- scenario: In en-US, formatNumber(0.001, { notation: 'scientific' }) writes '1E-3'. Intl identifies the exponent sign as exponentMinusSign, which bypasses the minus normalization. The localized formatting API promises the same Unicode minus in this position.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only the mantissa's minus part is normalized
- confidence: sure

## A missing display kind can still force its stacked rendering option
- where: packages/quantity/src/present.ts:138 (present)
- scenario: An app registers a decimal replacement that supplies MathML for optional use. A saved quantity with an unavailable custom kind carries form: 'stacked'. The fallback passes decimal a display with form removed, but present still sets stacked from the original tag. A renderer switches to MathML even though presenting that same number as decimal does not request stacked output.
- evidence: read
- severity: low
- fix:
- size: line
- cause: MathML selection reads the unresolved display
- confidence: sure

## retag promises to preserve methods that its object spread drops
- where: packages/quantity/src/quantity.ts:57 (retag)
- scenario: Pass an instance of a class with a public numeric value and a prototype method label() to retag(reading, 2). The instance structurally satisfies Tagged, and the result is typed as the same class, so retag(reading, 2).label() typechecks but throws. The return type should match what survives the copy, or the copy must preserve the supported class behavior.
- evidence: read
- severity: low
- fix:
- size: design
- cause: structural subtype preserved in the type but erased by object spread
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
