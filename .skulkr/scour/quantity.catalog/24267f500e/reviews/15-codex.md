## A time-unit alias can change the meaning of duration's own minute suffix
- where: packages/quantity/src/kinds/duration.ts:142 (durationTerms)
- scenario: Register `{ name: 'millisecond', symbol: 'ms', compact: 'm' }` for an app's compact millisecond readouts. The units-style duration formatter still writes 120 seconds as `2m`, but its parser now returns 0.002 seconds. Duration's own minute shorthand must retain its meaning in text the duration formatter writes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: catalog aliases take precedence over a reserved formatter suffix
- confidence: sure

## Gregorian displays without an era silently turn BCE dates into CE dates
- where: packages/quantity/src/kinds/instantLocalized.ts:65 (yearOf)
- scenario: Format 1 BCE with a UTC Gregorian instant using numeric year, month, and day, with no era and an origin in 1 BCE. Intl writes year 1, but the parser searches exclusively in 1 CE. It should use the origin's era for an omitted era field, as it does for other omitted date fields.
- evidence: read
- severity: low
- fix:
- size: function
- cause: implicit Gregorian era always interpreted as CE
- confidence: sure


## Duration speech can name an unrelated unit after a catalog registration
- where: packages/quantity/src/kinds/duration.ts:106 (durationKind.speak)
- scenario: In a surveying app, register `{ name: 'arcminute', symbol: 'min', spoken: ['arcminute', 'arcminutes'] }` for angles. A 120-second duration still formats as `2m`, but its spoken text becomes `2 arcminutes`. The fixed duration term is two minutes of time.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/measure.ts
- size: function
- cause: speech resolves fixed time units through shadowable short symbols
- confidence: sure

## Changing the Hebrew year can move an omitted month past the leap month
- where: packages/quantity/src/kinds/instantCalendar.ts:202 (daysFor)
- scenario: Use a UTC Hebrew-calendar display with just a numeric year, and an origin of 7 June 2024 in Sivan 5784. Parse the text the display writes for year 5785. The omitted month should remain Sivan. The parser copies the month index from the leap year 5784 into the common year 5785, where that index is Tamuz.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: omitted month carried by ordinal across different year layouts
- confidence: sure

## An out-of-range Buddhist year throws while parsing editable text
- where: packages/quantity/src/kinds/instantCalendar.ts:127 (dayIn)
- scenario: In a UTC `th-TH` instant field with `{ year: 'numeric', month: 'numeric', day: 'numeric' }`, paste `1/1/999999`. The text matches the locale's date shape, and the calendar lookup extrapolates almost a million years from the epoch. Intl throws a RangeError when asked to format that estimate. An invalid typed instant should return NaN.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: extrapolated calendar day is formatted without a Date range check
- confidence: sure

## A year-and-zone readout can sleep through the entire daylight-saving season
- where: packages/quantity/src/kinds/instantChange.ts:9 (MAX_STEPS)
- scenario: In en-US, use `instant({ fields: { year: 'numeric', timeZoneName: 'short' }, timeZone: 'America/New_York', origin: Date.UTC(2025, 11, 16) })` at 1 January 2026 UTC, moving forward one second per second. The hourly scan gives up about 17 days later. The wider search samples about 33 and 327 days beyond that point, both still showing 2026 and EST. It discards the intervening March change to EDT and schedules the wake after the November return to EST instead.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/time.ts
- size: function
- cause: bounded hourly scan hands recurring zone names to a search that assumes the change holds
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
packages/quantity/src/kinds/duration.ts
packages/quantity/src/kinds/instantCalendar.ts
packages/quantity/src/kinds/instantChange.ts
packages/quantity/src/kinds/instantLocalized.ts
packages/quantity/src/kinds/instantParse.ts
packages/quantity/src/kinds/instantShape.ts
packages/quantity/src/kinds/instantZone.ts

<!-- done: 6 findings, files read: 16 -->
