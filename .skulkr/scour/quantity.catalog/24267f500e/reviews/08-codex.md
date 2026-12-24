## A catalog collision makes a unit format with another unit's symbol
- where: packages/quantity/src/catalog.ts:181 (unitSymbol)
- scenario: Register a custom unit with symbol `rod`, then another unit with symbol `rd` and alias `rod`. Looking up the first unit by its canonical name still succeeds, but formatting it emits `rod`, which the same catalog now resolves to the second unit. A conversion table containing both canonical names can then parse the formatted value with the second unit's scale.
- evidence: read
- severity: medium
- size: design
- cause: formatting chooses forms without checking current ownership of their text
- confidence: sure

## Released unit registrations leave an unbounded name history
- where: packages/quantity/src/catalog.ts:135 (registerUnit)
- scenario: An editor registers document-specific unit names when loading a document and releases them when closing it. Each distinct name remains in listOrder for the life of the process, so repeatedly opening documents keeps growing that map even when the live catalog returns to its built-in size.
- evidence: read
- severity: low
- size: design
- cause: permanent name ordering survives disposal
- confidence: sure

## Normalizing bands after moving the minimum past a seam reverses the first band
- where: packages/quantity/src/bands.ts:23 (normalizeBands)
- scenario: Normalize starts 0, 20, and 40 after updating the domain minimum to 30. The result starts at 30, 20, and 40, so the first band has bounds [30, 20] despite the partition invariant. The operation needs to account for crossed seams or reject that minimum.
- evidence: read
- severity: medium
- size: design
- cause: pinning the first start without checking interior seams
- confidence: sure

## Equivalent unit spellings prevent a range from sharing its suffix
- where: packages/quantity/src/composite.ts:40 (sameMeasure)
- scenario: Format a range with endpoints `tag(2, unit(), 'foot')` and `tag(5, unit(), 'ft')`. Both endpoints use the same catalog unit and display `ft`, but the range writes `2ft–5ft` instead of the documented shared suffix `2–5ft`.
- evidence: read
- severity: low
- size: function
- cause: comparison of raw tag spellings
- confidence: sure

## A nonexistent local time is silently committed as a different time
- where: packages/quantity/src/kinds/instantZone.ts:55 (msInZone)
- scenario: Parse `2026-03-08 02:30` in America/New_York. The two offset guesses produce 06:30 UTC, which renders as 01:30 local. The requested 02:30 is in the spring-forward gap and should be rejected as a wall time with no matching instant.
- evidence: read
- severity: medium
- size: function
- cause: no wall-time verification after offset adjustment
- confidence: sure

## Localized parsing ignores the zone label that distinguishes repeated hours
- where: packages/quantity/src/kinds/instantLocalized.ts:40 (localizedWall)
- scenario: Use en-US with numeric date, hour and minute, `timeZoneName: 'short'` and America/New_York. The two occurrences of 01:30 on November 1, 2026 format with EDT and EST respectively. Parsing the EST text drops EST and chooses the EDT occurrence, an hour earlier.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantParse.ts, packages/quantity/src/kinds/instantZone.ts
- size: design
- cause: captured zone labels are discarded before wall-time resolution
- confidence: sure

## Invalid numeric UTC offsets are accepted as valid instants
- where: packages/quantity/src/kinds/instantParse.ts:34 (isoMs)
- scenario: Enter `2026-11-26T14:32+05:60`. Parsing returns 08:32 UTC, as though the offset were +06:00. An offset with a minute field of 60 should be rejected.
- evidence: read
- severity: low
- size: line
- cause: offset components are converted without range checks
- confidence: sure

## Thai default instant text cannot be entered back into its own display
- where: packages/quantity/src/kinds/instantLocalized.ts:76 (shapeOf)
- scenario: Format an instant with the default date and time fields in th-TH, where Intl uses the Buddhist calendar. Parsing the displayed value with the same options returns NaN even though the display contract says it accepts its own locale form.
- evidence: read
- severity: medium
- size: design
- cause: parser only supports Gregorian and ISO calendars
- confidence: sure

## An explicit numbering system can make the parser reject the digits it displays
- where: packages/quantity/src/kinds/instantLocalized.ts:35 (localizedWall)
- scenario: Use en-US and `fields: { year: 'numeric', month: 'numeric', day: 'numeric', numberingSystem: 'arab' }`. The formatter writes Arabic-Indic digits. The parser normalizes digits using the base locale instead of the formatter's numbering system, so the numeric fields do not match as numbers.
- evidence: read
- severity: low
- size: function
- cause: digit normalization ignores DateTimeFormat field options
- confidence: sure

## Flexible day periods printed outside the sampled hours fail to parse
- where: packages/quantity/src/kinds/instantLocalized.ts:114 (wordsOf)
- scenario: With en-US, UTC, and `fields: { hour: 'numeric', hour12: true, dayPeriod: 'long' }`, a 10:00 instant is written as `10 in the morning`. The lookup samples only 03:00 and 15:00, which supply `at night` and `in the afternoon`. The displayed morning text is rejected, and a period shared by AM and PM cannot be mapped reliably from one sample either.
- evidence: read
- severity: low
- size: design
- cause: flexible day periods treated as two fixed AM and PM labels
- confidence: sure

## A weekday that contradicts the date is silently ignored
- where: packages/quantity/src/kinds/instantLocalized.ts:48 (wallFrom)
- scenario: Edit the weekday of an en-US full date from `Thursday, November 26, 2026` to `Friday, November 26, 2026`. The parser recognizes Friday but still commits Thursday, despite the entered fields naming no consistent date.
- evidence: read
- severity: low
- size: function
- cause: parsed weekday never checked against the resolved date
- confidence: sure

## A cached default-zone formatter survives a change to the runtime's zone
- where: packages/quantity/src/kinds/instantZone.ts:34 (zoneFormat)
- scenario: In Node, read an instant without a timeZone while process.env.TZ is UTC, then change process.env.TZ to America/New_York, as the instant parser tests do. Localized formatting creates a new formatter using New York, while offsetless parsing still uses the cached UTC formatter. A localized value shown as 09:32 in New York comes back as 09:32 UTC.
- evidence: read
- severity: low
- size: line
- cause: default-zone cache key omits the resolved runtime zone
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

<!-- done: 12 findings, files read: 12 -->
