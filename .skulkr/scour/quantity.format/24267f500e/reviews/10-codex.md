## Instant accepts calendar options whose output its parser rejects
- where: packages/quantity/src/kinds/time.ts:35 (InstantDisplay.fields)
- scenario: Show a date with `instant({ fields: { dateStyle: 'medium', calendar: 'buddhist' }, timeZone: 'UTC' })` and type its displayed text back in. Intl renders the Buddhist date, but localizedWall declines the calendar and parseAs returns NaN. The same happens with the default calendar in th-TH. The instant display promises to read its locale form.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: design
- cause: formatter and parser support different calendars
- confidence: sure

## Instant round-trips can change the offset during the fall clock change
- where: packages/quantity/src/kinds/time.ts:86 (instantKind.parse)
- scenario: Format 2026-11-01T06:30:00Z in America/New_York with date, hour, minute and `timeZoneName: 'short'` in en-US. The text identifies 1:30 AM EST. The parser ignores the EST capture and msInZone picks 1:30 AM EDT at 05:30Z. The visible zone label contains the information needed to keep the original instant.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts, packages/quantity/src/kinds/instantZone.ts
- size: design
- cause: displayed zone label discarded
- confidence: sure

## Instant's explicit numbering system can make displayed digits unreadable
- where: packages/quantity/src/kinds/time.ts:35 (InstantDisplay.fields)
- scenario: Use en-US and `instant({ timeZone: 'UTC', fields: { dateStyle: 'medium', numberingSystem: 'arab' } })`. Intl writes the day and year with Arabic-Indic digits. The localized parser samples that same format but normalizes digits against en-US alone. Its numeric captures require ASCII digits, so the displayed date reads back as NaN.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: function
- cause: digit normalization ignores the field-level numbering system
- confidence: sure

## Instant accepts mistyped ISO offsets and silently shifts the time
- where: packages/quantity/src/kinds/time.ts:86 (instantKind.parse)
- scenario: Type `2026-11-26T14:32+05:60` into an instant field. The parser subtracts six hours and accepts the value. An ISO offset's minute field cannot be 60, so the input should return NaN.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantParse.ts
- size: line
- cause: unchecked ISO offset fields
- confidence: sure

## Replacing an infinity label leaves the old literal type on the result
- where: packages/quantity/src/quantity.ts:27 (withInfinity)
- scenario: Call `withInfinity({ kind: 'decimal', infinity: 'never' } as const, 'unlimited')`. TypeScript still allows assigning the result's infinity to a variable of literal type `'never'`, even though the runtime value is `'unlimited'`. The return type must reflect the new label.
- evidence: read
- severity: low
- fix:
- size: design
- cause: generic return type preserves an overwritten property
- confidence: sure

## Adjacent compound terms fail when a unit suffix ends in a digit
- where: packages/quantity/src/number.ts:218 (compoundTermsOf)
- scenario: With an area unit table `{ cm2: 100, mm2: 1 }`, `1cm2 25mm2` reads as 125 but `1cm225mm2` returns NaN. The longest backwards number scan consumes the 2 from cm2 and leaves the unrecognized suffix cm. There is only one valid split using these unit names.
- evidence: read
- severity: low
- fix:
- size: design
- cause: greedy number scan consumes a unit-name digit
- confidence: sure

## A nonexistent local time parses as a different clock time
- where: packages/quantity/src/kinds/time.ts:86 (instantKind.parse)
- scenario: In America/New_York, parse `2026-03-08 02:30` using the ISO minute display. Clocks skip from 01:59 to 03:00 that day. The offset iteration still yields an instant, which formats as 01:30. Parsing should reject the unavailable wall time or apply a consistent, documented gap policy.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantZone.ts
- size: function
- cause: resolved instant is never checked against the requested wall time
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
