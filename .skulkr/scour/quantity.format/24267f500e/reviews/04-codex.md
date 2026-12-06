## Instant parsing ignores the display's time zone
- where: packages/quantity/src/kinds/time.ts:77 (instantKind.parse)
- scenario: A viewer in UTC edits an ISO-minute instant displayed in America/New_York as `2026-11-26 14:32`. Parsing the unchanged text uses the viewer's zone and moves the instant five hours earlier. A date-only string instead uses UTC even on a viewer in the display's local zone.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: Date.parse does not receive the displayed time zone
- confidence: sure

## ISO instant formatting writes incorrect years before 1000 CE
- where: packages/quantity/src/kinds/time.ts:58 (isoParts)
- scenario: Formatting `0001-01-01T00:00:00Z` as an ISO date in UTC writes `1-01-01`. The ISO year must be `0001`. A date in astronomical year 0 also writes year 1 because the formatter returns a Gregorian year of era and the code drops the era.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unpadded Gregorian year of era
- confidence: sure

## A finite instant outside the Date range throws during presentation
- where: packages/quantity/src/kinds/time.ts:71 (instantKind.format)
- scenario: Presenting `1e13` as epoch seconds passes the finite check and sends `1e16` milliseconds to Intl.DateTimeFormat, which throws RangeError beyond the Date limit of ±8.64e15 ms. An out-of-range instant should use the invalid-value fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: finite check omits Date range
- confidence: sure

## Relative countdowns wake late at fractional thresholds
- where: packages/quantity/src/kinds/time.ts:168 (relativeKind.nextChange)
- scenario: With a threshold of 59.5 seconds, the formatter promotes a truncated count of 60 to minutes. A countdown from 60.1 seconds should wake just after 0.1 seconds, when the count drops to 59. The scheduler uses a floor of 59.5 and waits 0.601 seconds.
- evidence: read
- severity: low
- fix:
- size: function
- cause: threshold interpreted differently by formatting and scheduling
- confidence: sure

## Relative scheduling assumes zero is always moving away from now
- where: packages/quantity/src/kinds/time.ts:167 (relativeKind.nextChange)
- scenario: In en-US with the default numeric style, a readout at zero shows `in 0 sec.`. With rate −1 it shows `0 sec. ago` immediately after zero, but schedules its first wake a full second away, when it already shows `1 sec. ago`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero branch ignores the direction of the sign change
- confidence: sure

## Relative automatic wording can leave the text unchanged at the scheduled wake
- where: packages/quantity/src/kinds/time.ts:168 (relativeKind.nextChange)
- scenario: With `relative({ numeric: 'auto' })` in en-US, a value of 0.4 at rate −1 shows `now`. The scheduled wake at 0.401 seconds still shows `now`; the first text change is at 1.4 seconds, to `1 sec. ago`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scheduling uses numeric boundaries without comparing localized wording
- confidence: sure

## Instant parsing can swap day and month on its own localized output
- where: packages/quantity/src/kinds/time.ts:77 (instantKind.parse)
- scenario: In en-GB with numeric year, month and day fields, 2 January 2026 displays as `02/01/2026`. On engines that accept slash-delimited dates in US order, parsing the unchanged string returns 1 February 2026 despite the en-GB context.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: Date.parse ignores the locale and requested fields
- confidence: sure

## Text-change search can skip a transient change and report a later one
- where: packages/quantity/src/nextChange.ts:24 (searchedChange)
- scenario: A custom indicator displays a warning only while progress is between 20 and 30, and a completed state at 100. Starting at 0 with rate 1, the search probes near 10 and then near 100, skipping the warning. The scheduled wake is around completion, so a readout relying on it never displays the warning.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: exponential bracketing assumes the initial text never returns before the first differing probe
- confidence: sure

## Relative countdowns can skip an earlier threshold when several units are promoted
- where: packages/quantity/src/kinds/time.ts:133 (counted)
- scenario: With thresholds of 120 seconds and 1 minute, a countdown at 130 seconds shows `in 0 hr.`. It should wake just after falling below 120 seconds, when it shows seconds. The unit scan overwrites its 120-second floor with 60 and schedules the wake 70 seconds away.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the floor drops an earlier promotion requirement
- confidence: sure

## A short case-sensitive suffix can steal a longer unit match
- where: packages/quantity/src/number.ts:307 (unitEndingAt)
- scenario: With `{ m: 100, mm: 0.1 }`, typing `2Mm` chooses the exact trailing `m`. The prefix `2M` is parsed as two million and the result is 200 million. The documented longest-match rule would read `Mm` as millimeters and return 0.2.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exact-case pass runs before comparing suffix lengths
- confidence: sure

## Compound amounts reject digits that belong to custom unit names
- where: packages/quantity/src/number.ts:288 (compoundValue)
- scenario: With `{ m2: 1, cm2: 0.0001 }`, the backwards walk recognizes both terms in `2m2 30cm2`, but the conversion counts the digits in both unit names as extra numeric terms and returns NaN instead of 2.003.
- evidence: read
- severity: low
- fix:
- size: function
- cause: numeric spans are discarded and rediscovered by scanning unit text
- confidence: sure

## Currency parsing reads German whole-price shorthand as negative
- where: packages/quantity/src/number.ts:209 (numberWithin)
- scenario: In de-DE, `parseAs('1.000,- €', currency('EUR'), { locale: 'de-DE' })` reads −1000. In this price notation the dash replaces the cents and the amount is positive. The number matcher includes the final comma, so the trailing dash is treated as a sign.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: any dash outside the numeric span denotes a negative amount
- confidence: sure

## Currency parsing silently drops a magnitude suffix separated by a space
- where: packages/quantity/src/number.ts:206 (numberWithin)
- scenario: In en-US, typing `$2.5 M` into a currency field commits 2.5. The ordinary number parser accepts `2.5 M` as 2,500,000, and the currency parser accepts the same magnitude when the suffix touches the number.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: currency extraction requires an adjacent suffix and discards the tail
- confidence: sure

## The English grouping fallback loses digits already normalized from the requested locale
- where: packages/quantity/src/number.ts:86 (parseNumberIn)
- scenario: In ar-EG, typing `١,٢٣٤` with Arabic digits and an ASCII grouping comma returns NaN. The first pass normalizes the digits but preserves the comma, and the en-US fallback restarts from the Arabic digits. Retaining the normalized digits for the fallback yields 1234.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fallback discards digit normalization
- confidence: sure

## The number parser documentation promises inputs the parser intentionally rejects
- where: packages/quantity/src/localized.ts:37 (parseNumber)
- scenario: A caller relying on the claim that the parser accepts anything parseSignedNumber accepts can pass `0x10` or `Infinity`. parseSignedNumber returns 16 or Infinity, but parseNumber rejects both through its decimal-only grammar. The public documentation should describe the narrower input grammar.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation conflates JavaScript numeric syntax with typed decimal syntax
- confidence: sure

## A decimal override applies to an untagged value but is bypassed for an unknown tag
- where: packages/quantity/src/present.ts:45 (displayKindOf)
- scenario: An app registers a decimal replacement and opens a document carrying a display kind it does not have. Its untagged values use the replacement, while values tagged with the unknown kind use the built-in decimal implementation despite both resolving to decimal.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fallback bypasses registered decimal resolution
- confidence: sure

## Bare quantities ignore a registered decimal next-change handler
- where: packages/quantity/src/nextChange.ts:48 (nextChangeFor)
- scenario: An app replacing decimal with a custom formatter and next-change handler sees bare values rendered by the replacement. For those same values nextChangeFor selects built-in decimal and searches, ignoring the handler that it would call if the caller passed an explicit decimal display.
- evidence: read
- severity: medium
- fix: packages/quantity/src/present.ts
- size: function
- cause: scheduling resolves the kind before applying the same default as presentation
- confidence: sure

## Retagging can return a number that contradicts its declared literal type
- where: packages/quantity/src/quantity.ts:58 (retag)
- scenario: `const middle: 0.5 = retag(0.5, 0.25)` is accepted by TypeScript because Q is inferred as 0.5, but middle holds 0.25. The same cast preserves literal value fields in tagged subtypes after changing those values.
- evidence: read
- severity: medium
- fix: packages/quantity/src/view.ts
- size: design
- cause: returns the input subtype after replacing its numeric value
- confidence: sure

## Compact formatting grows without a width bound above trillions
- where: packages/quantity/src/number.ts:67 (formatCompactIn)
- scenario: In en-US a compact readout renders 1e12 as `1.00T`, 1e15 as `1,000T`, and keeps adding integer digits for larger values. The API promises a compact three-significant-figure readout that holds its width regardless of value.
- evidence: read
- severity: low
- fix: packages/quantity/src/kinds/plain.ts, packages/quantity/src/localized.ts
- size: design
- cause: Intl caps the English compact scale at trillions
- confidence: sure

## A trailing decimal mark is accepted for a single unit but rejected in a compound
- where: packages/quantity/src/number.ts:274 (termNumberEndingAt)
- scenario: With feet and inches accepted, `5.ft` parses as five feet, but `5.ft 3in` returns NaN as soon as the same number token is used in a compound. The single-term decimal grammar permits a trailing point, while the compound scanner requires a digit directly before the unit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: compound terms use a narrower decimal grammar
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

<!-- done: 20 findings, files read: 9 -->
