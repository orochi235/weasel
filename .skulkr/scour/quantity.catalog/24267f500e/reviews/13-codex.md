## Re-registering a unit from its removal notification preserves its old list position
- where: packages/quantity/src/catalog.ts:143 (registerUnit)
- scenario: Register custom units alpha and beta in that order. A unitRegistry subscriber immediately registers alpha again when the last alpha registration is released. The release notifies subscribers before releasing alpha's name hold, so the new registration inherits alpha's old slot and catalogUnits lists alpha before beta. Once the last entry has been removed and is observably absent, a new registration should put alpha after beta.
- evidence: read
- severity: low
- size: line
- cause: name hold released after notification
- confidence: sure

## Nested locale probes can re-enter an earlier probe
- where: packages/quantity/src/fieldLocale.ts:33 (fieldLocale)
- scenario: With browser language de-DE, a replacement decimal formatter uses fieldLocale(ctx.locale) for its explicit locale and also uses formatNumber for a viewer-local number. During the de-DE probe's en-US comparison, the first call starts an en-US probe. That probe's formatter reaches de-DE through formatNumber. Only the innermost trial is recognized, so the same two probes recurse until the stack limit instead of reusing the active de-DE trial.
- evidence: read
- severity: medium
- size: function
- cause: recursion guard only checks the innermost locale trial
- confidence: sure

## A time-unit alias can change the value of duration text the package wrote
- where: packages/quantity/src/kinds/duration.ts:134 (durationTerms)
- scenario: Register an hour unit with an alias m, then format 120 seconds with duration({ style: 'units' }). The formatter still writes 2m for two minutes. The parser claims m for hours before inserting its minute shorthand, so reading that display text returns 7200 seconds instead of 120.
- evidence: read
- severity: medium
- size: function
- cause: duration formatter reserves a suffix that its parser lets aliases override
- confidence: sure

## Reading a Hebrew year alone can change the origin's month
- where: packages/quantity/src/kinds/instantCalendar.ts:202 (daysFor)
- scenario: Use en-US-u-ca-hebrew, UTC, fields { year: 'numeric' }, and an origin on 15 Nisan 5784. Reading the display's text for 5785 chooses 15 Iyar 5785. Nisan has index 7 in leap year 5784 and index 6 in 5785, so copying the array index rather than the calendar month shifts the hidden month. The reading should carry over 15 Nisan from the origin.
- evidence: read
- severity: low
- size: function
- cause: month identity inferred from ordinal position in a variable-length calendar year
- confidence: sure

## The instant scan skips a date change when a clock falls back across midnight
- where: packages/quantity/src/kinds/instantChange.ts:52 (instantChangeMs)
- scenario: Play a date-only instant forward from the first midnight of November 1, 2009 in America/St_Johns. At 00:01 the clock falls back to October 31 at 23:01. The one-day scan samples November 1 again after the rollback has ended, so it schedules the wake for November 2, skipping the first date change a minute after the start.
- evidence: read
- severity: medium
- size: function
- cause: scan assumes a wall-clock run cannot leave and return to the starting text between samples
- confidence: sure

## A narrow month name silently chooses one month in a non-Gregorian calendar
- where: packages/quantity/src/kinds/instantCalendar.ts:200 (daysFor)
- scenario: In en-US with calendar buddhist, month narrow and day numeric, the same displayed J 5 names January 5, June 5, and July 5. The calendar path picks the first matching month and returns an instant, even though the corresponding Gregorian parser returns NaN for this ambiguity. The localized reader promises NaN when a word leaves multiple interpretations.
- evidence: read
- severity: low
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: design
- cause: non-Gregorian matching merges distinct month-name interpretations into one search
- confidence: likely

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
