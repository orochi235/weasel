## Re-registering a unit during its release retains its old list position
- where: packages/quantity/src/catalog.ts:145 (registerUnit)
- scenario: Register custom units alpha then beta. In a unitRegistry subscriber, re-register alpha as soon as releasing its last registration makes catalogUnit('alpha') undefined. catalogUnits() still lists alpha before beta, although alpha was absent and its new registration should put it at the end.
- evidence: read
- severity: low
- fix:
- size: line
- cause: release notifies observers before dropping the name hold
- confidence: sure

## Locale probes accept the same wrong numeric result in both locales
- where: packages/quantity/src/fieldLocale.ts:66 (roundTrips)
- scenario: Register a decimal-kind replacement using the built-in formatter and a parser that returns parsed values in cents. fieldLocale('de-DE') reports that the locale round-trips, even though its displayed 0,5 parses to 50. The English reference is parsed by the same replacement and also returns 50, so the probe never checks the number it meant to verify.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: expected probe value comes from the parser under test
- confidence: sure

## A positive infinity label containing a hyphen triggers negative range spacing
- where: packages/quantity/src/composite.ts:63 (showsNegative)
- scenario: Present a range from 1 to Infinity with a display using infinity text 'no-limit'. The default separator becomes a spaced en dash even though neither end displays a minus sign.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sign detection searches anywhere before the first digit
- confidence: sure

## Duration aliases can change the meaning of built-in hour text
- where: packages/quantity/src/kinds/duration.ts:149 (termAt)
- scenario: Register 'second' with symbol 's' and alias 'H'. The catalog still gives lowercase 'h' to 'hour', but duration text '2h' now parses as 2 seconds, including text produced by formatting a two-hour duration in units style.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: folded matching takes the first term even when a later term matches exactly
- confidence: sure

## Arabic ranges repeat the percent sign because of a trailing direction mark
- where: packages/quantity/src/composite.ts:33 (measureTail)
- scenario: presentRange(0.25, 0.5, percent(), { locale: 'ar-EG' }) writes the percent sign on both endpoints. Intl emits a literal Arabic letter mark after each sign. measureTail stops at that literal and never sees the shared percent suffix.
- evidence: read
- severity: low
- fix:
- size: line
- cause: measure-tail detection treats a trailing bidi mark as visible content
- confidence: sure

## A zone-only readout can sleep through its next daylight-saving transition
- where: packages/quantity/src/kinds/instantChange.ts:21 (wallStepOf)
- scenario: Ask nextChangeFor for a New York instant on March 15, 2026 with only short timeZoneName shown, moving forward. Its next change from EDT to EST is November 1, 2026. The scan covers only 400 hours. The subsequent tenfold samples stay in EDT through late October and jump years ahead. A midpoint in spring 2029 is also EDT, which moves the lower search bound past the 2026 transition.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/time.ts
- size: design
- cause: fallback search assumes a recurring zone name stays changed
- confidence: sure

## An overlong localized calendar year throws during parsing
- where: packages/quantity/src/kinds/instantCalendar.ts:127 (dayIn)
- scenario: In a th-TH short-date field, duplicate the displayed year while pasting so the year run reads 6925692569. The digit pattern accepts it and dayIn estimates a day beyond the Date range. Intl.formatToParts then throws RangeError from dateOf, so invalid user input escapes parseAs instead of returning NaN.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: calendar probing formats an unchecked estimated epoch day
- confidence: sure

## Non-Gregorian narrow month names silently select the first of several dates
- where: packages/quantity/src/kinds/instantCalendar.ts:200 (daysFor)
- scenario: With en-US-u-ca-buddhist and narrow month plus numeric day and year, both March 15 and May 15 of 2026 render as 'M 15, 2569 BE'. Parsing that text chooses March. The equivalent Gregorian display rejects the ambiguous 'M' unless another field disambiguates it.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: design
- cause: calendar matches are passed through one date run that stops at the first hit
- confidence: sure

## Uppercased Turkish month names fail case-insensitive date entry
- where: packages/quantity/src/kinds/instantShape.ts:70 (shapeOf)
- scenario: For a tr-TR display with long month and numeric day and year, enter '5 NİSAN 2026' in place of '5 Nisan 2026'. The regular expression's Unicode case folding does not equate Turkish dotted capital İ with lowercase i, so the parser rejects the same month name.
- evidence: read
- severity: low
- fix:
- size: function
- cause: localized date words use locale-independent case folding
- confidence: sure

## Year-only calendar edits shift months after a leap month
- where: packages/quantity/src/kinds/instantCalendar.ts:202 (daysFor)
- scenario: With en-US-u-ca-hebrew, a year-only display, and an origin on 15 Nisan 5784 (April 23, 2024), change the displayed year to 5785. The parser should fill the omitted month from the origin and land on 15 Nisan 5785. It instead uses Nisan's position in the leap year's month list, which selects Iyar in the following common year.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: carries the month ordinal instead of the calendar month identity
- confidence: sure

## ISO end-of-day timestamps are rejected
- where: packages/quantity/src/kinds/instantParse.ts:35 (isoMs)
- scenario: Paste an ISO 8601 end-of-day timestamp such as '2026-11-26T24:00:00Z' into an instant field. It denotes midnight at the start of November 27, but the parser returns NaN because it validates hour 24 as an ordinary wall-clock hour before normalizing the date.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ISO validation lacks the midnight rollover case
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
<!-- done: 11 findings, files read: 16 -->
