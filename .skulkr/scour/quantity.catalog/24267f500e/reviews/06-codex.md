## Released unit names accumulate in the catalog
- where: packages/quantity/src/catalog.ts:135 (registerUnit)
- scenario: A document editor registers document-specific units when opening a file and calls every release callback when closing it. Each distinct canonical name stays in listOrder for the lifetime of the page, so repeatedly opening documents with different names grows retained state despite teardown.
- evidence: read
- severity: low
- fix: packages/quantity/src/catalog.ts
- size: design
- cause: permanent order map for transient names
- confidence: sure

## Edge reach permits moves beyond the requested limit
- where: packages/quantity/src/bands.ts:112 (edgeReach)
- scenario: With edges [0, 10, 20], locks [false, true], and limits [12, 30], requesting a minimum of 12 yields 10. The locked span caps the minimum at 10, so the constraints conflict, but the returned reach silently permits travel below 12 instead of exposing the conflict.
- evidence: read
- severity: low
- fix: packages/quantity/src/bands.ts
- size: design
- cause: conflicting limits collapsed outside the allowed interval
- confidence: sure

## Scientific exponents retain an ASCII minus in formatted parts
- where: packages/quantity/src/kind.ts:88 (intlParts)
- scenario: Calling the public intlParts helper with 0.001, en-US, and scientific notation produces a number part containing 1E-3. The helper normalizes a leading minus to U+2212 but leaves the exponent's exponentMinusSign part as ASCII despite merging it into the same number run.
- evidence: read
- severity: low
- fix: packages/quantity/src/kind.ts
- size: line
- cause: exponentMinusSign omitted from sign normalization
- confidence: sure

## A nonexistent spring-forward time silently becomes an earlier time
- where: packages/quantity/src/kinds/instantZone.ts:55 (msInZone)
- scenario: Parsing 2026-03-08 02:30 in America/New_York returns 06:30 UTC, which formats as 01:30 in New York. The two offset samples land on different sides of the transition, and the returned instant does not match the typed wall time. The instant parser promises NaN for text that does not name an instant.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantZone.ts
- size: function
- cause: resolved instant is never checked against the requested wall clock
- confidence: sure

## ISO offset components accept out-of-range hours and minutes
- where: packages/quantity/src/kinds/instantParse.ts:23 (isoMs)
- scenario: Editing an ISO timestamp and typing 2026-11-26T14:32+01:60 commits the same instant as +02:00. Typing +24:00 likewise shifts the instant by a day. Invalid offset components should produce NaN just as invalid clock components do.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantParse.ts
- size: line
- cause: unchecked offset components
- confidence: sure

## Flexible day periods reject text the same display writes
- where: packages/quantity/src/kinds/instantLocalized.ts:110 (wordsOf)
- scenario: An en-US instant with 12-hour hours, minutes, and dayPeriod long can show 9:30 in the morning. The reader samples only 03:00 and 15:00, yielding at night and in the afternoon, so its regex cannot read the morning text.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: function
- cause: assumes all day periods can be represented by two samples
- confidence: sure

## Narrow month names silently commit a different month
- where: packages/quantity/src/kinds/instantLocalized.ts:110 (wordsOf)
- scenario: An en-US date with month narrow displays March 15, 2026 with the month token M. The month lookup stores May over March for M, and committing the displayed text changes March to May. An ambiguous token needs a disambiguation rule or rejection.
- evidence: read
- severity: low
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: design
- cause: later colliding month abbreviations overwrite earlier ones
- confidence: sure

## A shown time-zone abbreviation cannot disambiguate the repeated fall-back hour
- where: packages/quantity/src/kinds/instantLocalized.ts:28 (localizedWall)
- scenario: An America/New_York display with timeZoneName short writes 01:30 EST for the second 01:30 on November 1, 2026. The parser discards EST and the offset solver selects the first 01:30, in EDT, moving the instant an hour earlier.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts, packages/quantity/src/kinds/instantZone.ts, packages/quantity/src/kinds/instantParse.ts
- size: design
- cause: time-zone parts are matched but discarded
- confidence: sure

## Typed 24-hour times wrap to midnight on the same date
- where: packages/quantity/src/kinds/instantLocalized.ts:48 (wallFrom)
- scenario: A field configured with hourCycle h23 accepts an edited time of 24:30 as 00:30. Only a display using h24 writes midnight with hour 24, but the parser rewrites 24 for every display before validating the hour.
- evidence: read
- severity: low
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: function
- cause: unconditional 24-to-0 normalization
- confidence: sure

## Two CSS absolute length units have no catalog metadata
- where: packages/quantity/src/catalog.ts:67 (BUILTIN)
- scenario: CSS_LENGTH_UNITS accepts pc and q, yet a caller resolving a parsed 2pc or 8q to its catalog CSS metadata gets undefined. The absolute lengths in, cm, mm, pt, and px have metadata through the same lookup.
- evidence: read
- severity: low
- fix: packages/quantity/src/catalog.ts
- size: line
- cause: CSS catalog omits picas and quarter-millimeters
- confidence: sure

## An origin on the 31st prevents a month-and-year display from reading shorter months
- where: packages/quantity/src/kinds/instantLocalized.ts:48 (wallFrom)
- scenario: An instant with origin Date.UTC(2026, 0, 31), UTC, and fields { month: 'long', year: 'numeric' } writes February 2026 for any instant in February. On commit the reader fills in day 31 from the origin and rejects its own text. A missing day needs a valid representative inside the shown month.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: function
- cause: origin day copied into a different month without validation or adjustment
- confidence: sure

## Files read

packages/quantity/src/bands.ts
packages/quantity/src/catalog.ts
packages/quantity/src/composite.ts
packages/quantity/src/cssUnits.ts
packages/quantity/src/endless.ts
packages/quantity/src/fieldLocale.ts
packages/quantity/src/index.ts
packages/quantity/src/infinity.ts
packages/quantity/src/kind.ts
packages/quantity/src/kinds/instantLocalized.ts
packages/quantity/src/kinds/instantParse.ts
packages/quantity/src/kinds/instantZone.ts

<!-- done: 11 findings, files read: 12 -->
