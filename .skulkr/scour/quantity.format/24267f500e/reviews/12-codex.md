## An instant cannot read back an explicit numbering system
- where: packages/quantity/src/kinds/time.ts:82 (instantKind.format and parse)
- scenario: With locale en-US, UTC, and instant({ fields: { year: 'numeric', month: 'numeric', day: 'numeric', numberingSystem: 'arab' }, timeZone: 'UTC' }), the formatter writes Arabic-Indic digits. The localized reader builds and matches its numeric captures using digits from the locale string alone, so it rejects its own output. The display's numbering-system override needs to apply to both paths.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: function
- cause: digit normalization ignores the formatter's numbering-system override
- confidence: sure

## Instants format in calendars their parser refuses
- where: packages/quantity/src/kinds/time.ts:82 (instantKind.format and parse)
- scenario: An instant with default fields, locale th-TH and zone UTC displays an ordinary Thai Buddhist date, but passing the displayed text to parseAs returns NaN. The writer accepts the locale's calendar and the localized reader rejects it outright, breaking the advertised localized readback.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts
- size: design
- cause: formatter and localized reader support different calendars
- confidence: sure

## A displayed UTC offset is ignored when reading a repeated local hour
- where: packages/quantity/src/kinds/time.ts:87 (instantKind.parse)
- scenario: In America/New_York on 2026-11-01 the two occurrences of 01:30 can be distinguished with timeZoneName: 'shortOffset' and full date and time fields. Formatting the later occurrence gives GMT-5, but the localized reader discards the timeZoneName part and resolves the ambiguous wall clock the same way as GMT-4. Both strings therefore read as one instant even though they carry distinct offsets.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantLocalized.ts, packages/quantity/src/kinds/instantParse.ts
- size: function
- cause: localized zone field is captured and discarded
- confidence: sure

## The live instant readout can sleep through changes in a repeating day period
- where: packages/quantity/src/kinds/time.ts:77 (instantKind)
- scenario: At UTC midnight with en-US fields { dayPeriod: 'long' }, advancing one second per second, the text starts as “at night” and changes that morning. The fallback search at value 0 samples 10,000 and 100,000 seconds, both still “at night” in their respective days. It has already excluded the first morning when it tests the next step. This recurring built-in format needs a way to find the first change.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/time.ts
- size: design
- cause: recurring instant text uses a search that assumes a change persists across samples
- confidence: sure

## Scientific formatting leaves the exponent minus as a hyphen
- where: packages/quantity/src/number.ts:26 (numberTextIn)
- scenario: In en-US, formatNumber(0.001, { notation: 'scientific' }) returns “1E-3” instead of the promised Unicode minus form “1E−3”. Intl classifies the exponent's hyphen as exponentMinusSign, which the replacement skips.
- evidence: read
- severity: low
- size: line
- cause: exponent minus part omitted from sign normalization
- confidence: sure

## Adjacent compound terms cannot follow a unit ending in a digit
- where: packages/quantity/src/number.ts:219 (compoundTermsOf)
- scenario: With { m2: 10000, cm2: 1 }, parseNumber('2m23cm2', units, 'en-US') should accept the adjacent-term spelling of '2m2 3cm2' and return 20003. The backwards scanner consumes '23' as the second number and then looks for a unit ending in 'm', so it rejects the text.
- evidence: read
- severity: low
- size: function
- cause: greedy number extraction consumes the preceding unit's final digit
- confidence: sure

## French grouping can merge a unit's digit into the next term
- where: packages/quantity/src/number.ts:173 (delocalized)
- scenario: With { m2: 10000, cm2: 1 }, parseNumber('2m2 300cm2', units, 'fr-FR') should return 20300. The locale pass rewrites '2 300' to '2300' before recognizing the unit boundary, so even the spaced spelling is rejected.
- evidence: read
- severity: low
- size: design
- cause: locale grouping is recognized across a compound term boundary
- confidence: sure

## Summing typed decimal terms introduces noise into ordinary amounts
- where: packages/quantity/src/number.ts:275 (compoundValue)
- scenario: With { mm: 0.1, cm: 1 }, parseNumber('1mm 0.2cm', units, 'en-US') returns 0.30000000000000004 while the equivalent '3mm' returns 0.3. The term scaling avoids multiplication noise but the sum reintroduces it, so two typed forms of the same dimension commit different numbers.
- evidence: read
- severity: low
- fix: packages/quantity/src/places.ts
- size: function
- cause: scaled decimal terms are accumulated with raw floating-point addition
- confidence: sure

## An instant in a spring-forward gap reads as a different wall time
- where: packages/quantity/src/kinds/time.ts:87 (instantKind.parse)
- scenario: With instant({ iso: 'minute', timeZone: 'America/New_York' }), parsing '2026-03-08 02:30' succeeds and formats back as '2026-03-08 01:30'. The requested clock reading never occurs in that zone. The parser should reject it rather than silently commit a different clock reading.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantZone.ts
- size: function
- cause: offset iteration accepts an epoch whose wall fields disagree with the input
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

<!-- done: 9 findings, files read: 9 -->
