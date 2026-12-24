## Releasing custom units retains every distinct name for the lifetime of the module
- where: packages/quantity/src/catalog.ts:135 (registerUnit)
- scenario: A document editor registers a document-scoped unit under a unique name on each import and calls the returned cleanup on close. The catalog entries are removed, but listOrder grows with every document opened and never releases those names.
- evidence: read
- severity: low
- size: design
- cause: permanent registration-order history
- confidence: sure

## A short seam list creates bands with undefined starts
- where: packages/quantity/src/bands.ts:53 (withSeams)
- scenario: An editor derives one seam for a two-band layout, then applies that edit to the current three-band layout after another split. Applying [12] to band starts [0, 10, 20] returns starts [0, 12, undefined], so the result no longer partitions the range and bandBounds returns an undefined endpoint.
- evidence: read
- severity: low
- size: function
- cause: unchecked seam count
- confidence: sure

## Locale probes accept a parser that consistently returns the wrong number
- where: packages/quantity/src/fieldLocale.ts:50 (roundTrips)
- scenario: A registered decimal replacement for whole-number editing accidentally rounds every parsed value to an integer while retaining decimal formatting. Both de-DE and en-US parse their displayed 0.5 probe as the same integer, so the locale check passes instead of detecting that the field cannot read back what it shows.
- evidence: read
- severity: low
- size: function
- cause: parser output used as its own reference
- confidence: sure

## A nonexistent local time commits as a different wall time
- where: packages/quantity/src/kinds/instantZone.ts:58 (msInZone)
- scenario: Enter 2026-03-08 02:30 into an instant field for America/New_York. The first offset is UTC−05 and the next is UTC−04. The result is 06:30Z, which the same field shows as 01:30. The entered wall time never occurred and should be rejected.
- evidence: read
- severity: medium
- size: function
- cause: offset iteration returns an unchecked candidate
- confidence: sure

## Invalid ISO offset fields are accepted as a different offset
- where: packages/quantity/src/kinds/instantParse.ts:34 (isoMs)
- scenario: Pasting 2026-11-26T14:32+05:60 into an instant field returns 08:32Z, treating the malformed offset as +06:00. The parser promises NaN for text outside its date formats.
- evidence: read
- severity: low
- size: line
- cause: missing offset field range checks
- confidence: sure

## Localized date displays using non-Gregorian calendars cannot read their own text
- where: packages/quantity/src/kinds/instantLocalized.ts:80 (shapeOf)
- scenario: An instant field using the default fields and th-TH formats a modern date using the Buddhist calendar. Committing its displayed text returns NaN because the reader rejects that resolved calendar, although the public instant display promises to read its locale form.
- evidence: read
- severity: medium
- size: design
- cause: formatting and parsing support different calendars
- confidence: sure

## Flexible day periods reject ordinary hours written by the display
- where: packages/quantity/src/kinds/instantLocalized.ts:113 (wordsOf)
- scenario: An en-US instant field with hour, minute, hour12 and dayPeriod: 'long' can write 8:00 in the morning. The parser learns only the periods at 03:00 and 15:00, so its pattern does not accept the morning text that the field produced.
- evidence: read
- severity: low
- size: function
- cause: two samples assume every day period is AM or PM
- confidence: sure

## Narrow month labels silently change the month on commit
- where: packages/quantity/src/kinds/instantLocalized.ts:124 (wordsOf)
- scenario: An en-US UTC date field with numeric year and day and month: 'narrow' displays March 15 and May 15 with the same M. Committing the March display selects May because the month table overwrites the March entry. An ambiguous label should not silently be assigned to one month.
- evidence: read
- severity: low
- size: function
- cause: duplicate localized labels overwrite earlier meanings
- confidence: sure

## Localized GMT offsets are discarded when reading an ambiguous clock time
- where: packages/quantity/src/kinds/instantLocalized.ts:39 (localizedWall)
- scenario: Display the second 01:30 on 2026-11-01 in America/New_York with date and clock fields and timeZoneName: 'longOffset'. The text includes GMT−05:00 (with Intl's offset spelling), but the reader ignores the zone part and resolves 01:30 to the first occurrence at 05:30Z instead of preserving 06:30Z.
- evidence: read
- severity: low
- fix: packages/quantity/src/kinds/instantParse.ts
- size: design
- cause: displayed offset discarded before wall-time resolution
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

<!-- done: 9 findings, files read: 12 -->
