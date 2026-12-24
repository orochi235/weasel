## Deregistering a custom unit retains its name indefinitely
- where: packages/quantity/src/catalog.ts:135 (registerUnit)
- scenario: A long-lived editor registers generated unit names for successive documents and invokes each release on close → lookups disappear but the module-level ordering map retains every distinct name for the rest of the session.
- evidence: read
- severity: low
- size: design
- cause: ordering metadata outlives registrations
- confidence: sure

## A nonexistent spring-forward time silently moves to another hour
- where: packages/quantity/src/kinds/instantZone.ts:58 (msInZone)
- scenario: Parse `2026-03-08 02:30` with an ISO instant in America/New_York → the first estimate is 07:30 UTC and the second is 06:30 UTC, which displays as 01:30. The typed wall time never occurred and should be rejected.
- evidence: read
- severity: medium
- size: function
- cause: offset iteration does not verify the resulting wall time
- confidence: sure

## Localized time-zone fields are discarded even when they resolve a repeated hour
- where: packages/quantity/src/kinds/instantLocalized.ts:40 (localizedWall)
- scenario: Format the second New York 01:30 on November 1, 2026 with `timeZoneName: 'short'` → the text says EST, but parsing ignores the zone part and returns the first 01:30, which displays as EDT.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantZone.ts
- size: design
- cause: time-zone captures carry no meaning into wall-time resolution
- confidence: sure

## Flexible day periods reject times the same display just wrote
- where: packages/quantity/src/kinds/instantLocalized.ts:114 (wordsOf)
- scenario: In en-US use hour, minute, h12 and `dayPeriod: 'long'`. A 09:30 time is written with “in the morning” → the parser only sampled 03:00 and 15:00 and rejects that text.
- evidence: read
- severity: medium
- size: function
- cause: day periods sampled as if there were only AM and PM
- confidence: sure

## A narrow month name silently selects a different month
- where: packages/quantity/src/kinds/instantLocalized.ts:124 (wordsOf)
- scenario: Format March 15 in en-US with `month: 'narrow'` plus numeric year and day → the displayed month is M and parses as May, because May overwrites March's M. Ambiguous input should not silently select another month.
- evidence: read
- severity: low
- size: function
- cause: duplicate month names overwrite earlier meanings
- confidence: sure

## Twelve-hour parsing normalizes invalid hours into valid times
- where: packages/quantity/src/kinds/instantLocalized.ts:55 (wallFrom)
- scenario: Type `Nov 26, 2026, 25:32 PM` into an en-US default instant display → the modulo maps 25 to 1 and the input commits as 13:32 instead of failing validation.
- evidence: read
- severity: medium
- size: line
- cause: modulo applied before validating the hour cycle
- confidence: sure

## Localized instant displays can write dates their parser always rejects
- where: packages/quantity/src/kinds/instantLocalized.ts:75 (shapeOf)
- scenario: Use the default instant format with th-TH → Intl writes a Buddhist-calendar date, but even the unchanged displayed text returns NaN because the parser only accepts Gregorian and ISO calendars.
- evidence: read
- severity: medium
- size: design
- cause: formatter and parser support different calendars
- confidence: sure

## Invalid ISO time-zone offsets are accepted as arithmetic
- where: packages/quantity/src/kinds/instantParse.ts:34 (isoMs)
- scenario: Enter `2026-11-26T14:32+02:99` → it commits as 10:53 UTC by subtracting 219 minutes. A minute field of 99 is invalid and should return NaN.
- evidence: read
- severity: low
- size: line
- cause: offset components are never range-checked
- confidence: sure

## Moving seams can reverse a band or put it outside the partition
- where: packages/quantity/src/bands.ts:53 (withSeams)
- scenario: Call the documented seam edit on bands starting at 0, 30 and 60 in a 0–100 range with replacement seams [70, 60] → the middle band gets bounds [70, 60] despite the module's guarantee that its operations preserve the partition.
- evidence: read
- severity: medium
- size: design
- cause: unconstrained replacement seams are copied directly
- confidence: sure

## A date display that omits the day can reject entire months
- where: packages/quantity/src/kinds/instantLocalized.ts:58 (wallFrom)
- scenario: Use a UTC instant with origin January 31, 2026 and fields `{ year: 'numeric', month: 'long' }`. Formatting a date in February gives `February 2026` → the parser inserts day 31 and returns NaN. A displayed month needs a valid representative day within that month.
- evidence: read
- severity: medium
- size: function
- cause: the omitted day is inherited without checking the selected month
- confidence: sure

## A weekday-only display parses every weekday as the origin's date
- where: packages/quantity/src/kinds/instantLocalized.ts:58 (wallFrom)
- scenario: With UTC, Monday as origin, and `fields: { weekday: 'long' }`, type `Tuesday` → the parser recognizes Tuesday but returns Monday at midnight. A successful parse should display the named weekday.
- evidence: read
- severity: low
- size: design
- cause: the recognized weekday is ignored when constructing the date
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
