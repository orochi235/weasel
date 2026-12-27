## A shadowed symbol can make the catalog omit the spelling it writes
- where: packages/quantity/src/catalog.ts:205 (unitSpellings)
- scenario: Register a replacement foot with symbol 'ft' and alias 'feet', then register a different unit whose symbol is 'ft'. unitSymbol('foot') writes 'foot' because 'ft' now resolves to the other unit. unitSpellings('foot') contains only 'feet', omitting the actual emitted spelling.
- evidence: read
- severity: low
- size: function
- cause: fallback spelling added only if no aliases survive
- confidence: sure

## A catalog alias can change the value of a duration's own formatted text
- where: packages/quantity/src/kinds/duration.ts:134 (durationTerms)
- scenario: Register a replacement 'second' with symbol 's' and alias 'h'. A duration of 3600 seconds in units style still formats as '1h', but parsing it returns 1 second. The seconds entry claims 'h' before the fixed hour spelling is added. Duration's writer and reader should agree on the meaning of its emitted hour suffix.
- evidence: read
- severity: medium
- size: function
- cause: aliases can take precedence over the writer's fixed suffixes
- confidence: sure

## Re-registering a unit during its removal notification retains its old catalog position
- where: packages/quantity/src/catalog.ts:144 (registerUnit)
- scenario: Register custom units alpha and beta in that order. Subscribe to unitRegistry and, once its snapshot no longer has alpha, register alpha again from the callback. The removal emits before releasing alpha's name hold, so the new registration inherits the old position and catalogUnits lists alpha before beta. Once every old alpha registration is gone, the documented order puts the new alpha after beta.
- evidence: read
- severity: low
- size: line
- cause: name hold released after synchronous registry notification
- confidence: sure

## Non-Gregorian narrow month names silently pick one of several dates
- where: packages/quantity/src/kinds/instantCalendar.ts:200 (daysFor)
- scenario: In en-US with calendar 'buddhist' and numeric year and day plus a narrow month, January 15 and June 15 of 2026 produce the same text. Parsing it visits the first matching month and returns January 15. The corresponding Gregorian display refuses ambiguous narrow months, and the localized reader promises NaN when the text leaves several meanings.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: design
- cause: a single date search conflates distinct senses of the month label
- confidence: sure

## Uppercased Turkish month names fail the localized date reader
- where: packages/quantity/src/kinds/instantShape.ts:70 (shapeOf)
- scenario: Format May 15, 2026 with a long month in tr-TR and uppercase the displayed text using tr-TR before submitting it. The month changes from 'Mayıs' to 'MAYIS'. The locale's uppercase spelling is rejected because a Unicode case-insensitive regex does not equate dotless 'ı' with ASCII 'I'. The localized date reader otherwise accepts changes in case.
- evidence: read
- severity: low
- size: function
- cause: locale-insensitive case matching for localized words
- confidence: sure

## ISO end-of-day midnight is rejected
- where: packages/quantity/src/kinds/instantParse.ts:29 (isoMs)
- scenario: Paste '2026-11-26T24:00Z' into an instant display. Parsing returns NaN because the hour is validated before the ISO end-of-day form is normalized. The ISO timestamp denotes the same instant as '2026-11-27T00:00Z'.
- evidence: read
- severity: low
- size: function
- cause: ISO midnight passed directly to ordinary wall-hour validation
- confidence: sure

## A hyphen in a weekday name is treated as a negative range endpoint
- where: packages/quantity/src/composite.ts:63 (showsNegative)
- scenario: Present a range of instants with fields { weekday: 'long' } and locale 'pt-BR'. A Monday endpoint is 'segunda-feira', so its hyphen causes the default separator to be spaced as if the endpoint showed a minus sign.
- evidence: read
- severity: low
- size: function
- cause: minus detection scans all punctuation before the first digit
- confidence: sure

## Duration can read an exact catalog alias as a different unit
- where: packages/quantity/src/kinds/duration.ts:149 (termAt)
- scenario: Register 'MN' as an alias for seconds and 'mn' as an alias for minutes. The catalog resolves them separately, but parsing '2mn' as a duration yields 2 seconds because the matcher case-folds the earlier seconds alias before checking the exact minutes spelling. Exact case should decide between equal-length matches, as it does in the quantity unit reader.
- evidence: read
- severity: low
- size: function
- cause: first folded match wins over an exact match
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

<!-- done: 8 findings, files read: 16 -->
