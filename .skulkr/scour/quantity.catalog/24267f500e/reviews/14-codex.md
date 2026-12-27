## Re-registering a unit from its removal notification keeps its old catalog position
- where: packages/quantity/src/catalog.ts:144 (registerUnit)
- scenario: Register custom units alpha and beta in that order, then subscribe to unitRegistry and re-register alpha when its name disappears. Releasing the original alpha publishes the removal before releasing its name hold. The callback's new alpha inherits the hold and still lists before beta, although the last original registration was removed and the new alpha should list last.
- evidence: read
- severity: low
- size: line
- cause: name hold released after synchronous registry notification
- confidence: sure

## Arabic percentages repeat the shared sign in a range
- where: packages/quantity/src/composite.ts:31 (measureTail)
- scenario: Format 0.25 to 0.5 with percent() in ar-EG. Intl puts an Arabic Letter Mark after the percent sign. The trailing literal fails the whitespace test, so neither endpoint has a recognized measure tail and both retain their percent sign. The range contract calls for one shared sign after the second endpoint.
- evidence: read
- severity: low
- size: function
- cause: trailing bidi controls block measure detection
- confidence: sure

## An extra digit in a Buddhist year can throw from the instant parser
- where: packages/quantity/src/kinds/instantCalendar.ts:127 (dayIn)
- scenario: Paste a date with a mistyped year such as 2569999 into a th-TH instant field with dateStyle set to short or medium, using the rest of the locale's date format. The numeric capture accepts the year and dayIn estimates a Gregorian day beyond the Date range. dateOf then calls Intl.formatToParts on it and throws. Invalid input should parse as NaN.
- evidence: read
- severity: medium
- size: function
- cause: unbounded calendar-year estimate reaches Intl
- confidence: sure

## A year and zone readout can sleep through both DST changes
- where: packages/quantity/src/kinds/instantChange.ts:9 (instantChangeMs)
- scenario: Start at 2026-01-01T05:00Z with an origin of 2025-02-20T00:00Z and fields year: 'numeric', timeZoneName: 'short' in America/New_York. The 400-hour scan sees only 2026 EST. The widening search then samples February EST and December EST, skipping March's change to EDT. A live readout must wake at the March transition.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/time.ts
- size: function
- cause: bounded hourly scan hands recurring zone text to a widening search
- confidence: likely

## A narrow weekday with two meanings silently picks one when the day of month is present
- where: packages/quantity/src/kinds/instantLocalized.ts:56 (shownDates)
- scenario: In en-US, format March 1, 2022 with fields weekday: 'narrow', month: 'long', day: 'numeric'. The narrow T can mean Tuesday or Thursday, both of which occur on March 1 in different years. With the origin set to January 2022, reading the text takes the first match for either weekday. The parser documents returning NaN when a word still leaves more than one meaning.
- evidence: read
- severity: low
- size: line
- cause: weekday senses are merged whenever a day number is present
- confidence: sure

## A Gregorian date without an era reads as AD even when the origin is BC
- where: packages/quantity/src/kinds/instantLocalized.ts:62 (yearOf)
- scenario: Set a UTC Gregorian instant's origin to January 1 of 100 BC and show year, month, and day without an era. Formatting zero and parsing the result chooses January 1 of AD 100. The parser's rule for omitted date fields calls for the origin's era.
- evidence: read
- severity: low
- size: line
- cause: captured year conversion defaults to AD independently of the origin
- confidence: sure

## A registered time alias works in typed text but is ignored as a duration tag
- where: packages/quantity/src/kinds/duration.ts:46 (clockOf)
- scenario: Register 'mins' as an alias for minute, as duration.test.ts does. The duration parser reads '2 mins' as 120 seconds, but present(tag(2, duration(), 'mins')) shows '0:02'. Parsing '2:00' with the same tag also returns 120 instead of 2. The catalog resolves the alias to minutes while both tag-based paths silently use seconds.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/time.ts
- size: function
- cause: tag scaling bypasses the catalog used by typed duration terms
- confidence: sure

## A mistyped Gregorian year throws when the display includes the zone name
- where: packages/quantity/src/kinds/instantLocalized.ts:115 (monthNamed)
- scenario: In a UTC en-US instant with year, month, day, hour, minute and a short zone name, paste a valid formatted date after replacing 2026 with 2026000. The month prefilter builds dates from the captured year and passes NaN into Intl.formatToParts through zoneNameAt, so the edit throws instead of returning NaN.
- evidence: read
- severity: medium
- size: function
- cause: zone-name prefilter formats out-of-range month samples
- confidence: sure

## Turkish uppercase month names fail instant parsing
- where: packages/quantity/src/kinds/instantShape.ts:73 (shapeOf)
- scenario: Show a Gregorian date with month: 'long' in tr-TR. The formatter writes April as 'Nisan'. Typing the corresponding uppercase 'NİSAN' in the same date fails the month regex. Its case matching is locale-independent and does not equate Turkish dotted capital İ with lowercase i.
- evidence: read
- severity: low
- size: function
- cause: date words use Unicode default case matching instead of locale folding
- confidence: sure

## A hyphen in an infinity label is treated as a minus sign
- where: packages/quantity/src/composite.ts:63 (showsNegative)
- scenario: Present the range from 5 to positive infinity with withInfinity(decimal(), 'open-ended'). The internal hyphen causes a spaced en dash even though neither endpoint shows a minus sign.
- evidence: read
- severity: low
- size: line
- cause: minus detection scans all text before the first digit
- confidence: sure

## Listing the catalog can retain released registrations indefinitely
- where: packages/quantity/src/catalog.ts:161 (catalogUnits)
- scenario: Load a custom unit catalog, call catalogUnits() to populate a picker, then release all the registrations and unmount the picker. If the app never lists the catalog again, the module-level cache still holds the released units and alias arrays via both the old entries snapshot and the listed units. Registry lookups have already dropped the registrations.
- evidence: read
- severity: low
- size: line
- cause: catalog list cache invalidates lazily on the next list read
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
