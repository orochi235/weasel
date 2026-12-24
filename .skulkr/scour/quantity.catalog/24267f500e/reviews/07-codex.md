## Unregistering dynamically named units retains their names for the lifetime of the module
- where: packages/quantity/src/catalog.ts:135 (registerUnit)
- scenario: An editor registers units with document-specific names when opening a document and calls every release on close → lookup removes the units, but each distinct name stays in listOrder permanently. Repeated document opens grow the map without a bound tied to active registrations.
- evidence: read
- severity: low
- fix: packages/quantity/src/catalog.ts
- size: function
- cause: permanent ordering entries for released names
- confidence: sure

## Raising the minimum past an existing seam creates a reversed band
- where: packages/quantity/src/bands.ts:24 (normalizeBands)
- scenario: A controlled BandEditor has bands starting at 0, 25 and 75 over 0–100. Raise its minimum to 50 while retaining the bands → normalization produces starts 50, 25 and 75. bandBounds now returns [50, 25] for the first band, violating the partition invariant and leaving a seam outside the new range.
- evidence: read
- severity: medium
- fix: packages/quantity/src/bands.ts
- size: function
- cause: only the first start is reconciled with the new minimum
- confidence: sure

## Range suffix elision can hide that the ends use different units
- where: packages/quantity/src/composite.ts:40 (sameMeasure)
- scenario: Register a custom `survey-foot` with symbol `ft`, then call `presentRange(tag(2, unit('foot')), tag(5, unit('survey-foot')))` → both quantity tags have no unit and both displays have kind `unit`, so the result is `2–5ft`. The explicit display units differ, so each end should retain its own suffix as the spoken output does.
- evidence: read
- severity: low
- fix: packages/quantity/src/composite.ts
- size: function
- cause: comparison ignores the display's explicit unit
- confidence: sure

## A nonexistent local time silently moves backward across the DST gap
- where: packages/quantity/src/kinds/instantZone.ts:55 (msInZone)
- scenario: Parse `2026-03-08 02:30` in `America/New_York`. The first offset guess yields 07:30Z, then the second yields 06:30Z → formatting the result shows 01:30. No instant matches 02:30 on that date, so the parser should reject that wall time under its invalid-time contract.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantZone.ts
- size: function
- cause: offset iteration never checks the resulting wall time
- confidence: sure

## An explicitly shown zone name cannot distinguish the repeated hour
- where: packages/quantity/src/kinds/instantLocalized.ts:97 (shapeOf)
- scenario: In `en-US` and `America/New_York`, display both occurrences of 01:30 on November 1, 2026 with date fields, hour, minute and `timeZoneName: 'short'` → one shows EDT and the other EST, but both parse to 05:30Z. The second should parse to 06:30Z, as explicitly identified by EST.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantZone.ts, packages/quantity/src/kinds/instantParse.ts
- size: design
- cause: zone-name capture is discarded before resolving the wall time
- confidence: sure

## Localized times written with flexible day periods can fail to read back
- where: packages/quantity/src/kinds/instantLocalized.ts:113 (wordsOf)
- scenario: Use `en-US`, UTC and `{ hour: 'numeric', minute: '2-digit', hour12: true, dayPeriod: 'long' }` → a noon or evening time uses a day period absent from the 03:00 and 15:00 samples. Parsing the formatter's own text returns NaN.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: function
- cause: two samples assumed to cover every day period
- confidence: sure

## Thai instant displays cannot parse their own dates
- where: packages/quantity/src/kinds/instantLocalized.ts:76 (shapeOf)
- scenario: Format a date using `instant({ timeZone: 'UTC' })` and `th-TH` → Intl writes the date in the locale's default Buddhist calendar, then parsing that same string returns NaN because the parser refuses the calendar. The documented localized format should read back, or the display should consistently use a calendar its reader supports.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/time.ts
- size: design
- cause: formatter and parser support different calendars
- confidence: sure

## Malformed ISO offsets are treated as valid shifts
- where: packages/quantity/src/kinds/instantParse.ts:34 (isoMs)
- scenario: Type `2026-11-26T14:32+05:60` into an instant field → the parser returns 08:32Z as if the user entered +06:00. An offset with 60 minutes should fail validation.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantParse.ts
- size: line
- cause: no validation of offset hours or minutes
- confidence: sure

## Narrow month labels silently resolve to the last matching month
- where: packages/quantity/src/kinds/instantLocalized.ts:124 (wordsOf)
- scenario: Format January 15, 2026 in en-US with `{ year: 'numeric', month: 'narrow', day: 'numeric' }`. January, June and July all use `J` → the lookup keeps July, so reading the displayed January date silently changes it to July 15. A reader needs to reject the ambiguous month or use a context that identifies it.
- evidence: read
- severity: low
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: function
- cause: duplicate narrow names overwrite earlier months
- confidence: sure

## Changing the viewer's time zone leaves cached instant conversions in the old zone
- where: packages/quantity/src/kinds/instantZone.ts:34 (zoneFormat)
- scenario: Format an ISO instant without a timeZone while the viewer's zone is New York, then change the system zone to Los Angeles without reloading the app → the same cached Intl.DateTimeFormat keeps using New York. A localized instant uses a fresh formatter and can now display Los Angeles time while its parser still converts in New York.
- evidence: read
- severity: low
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: function
- cause: cache keys omit the resolved default time zone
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

<!-- done: 10 findings, files read: 12 -->
