## Compound quantities reject magnitude suffixes accepted on their own
- where: packages/quantity/src/number.ts:251 (compoundTermsOf)
- scenario: In a millimeter field accepting `mm` and `cm`, `1.2kmm` reads as 1,200 mm, but `1.2kmm 5cm` reads as NaN. Both terms have accepted units and should sum to 1,250 mm. The backwards compound scanner stops at the `k`, before the ordinary number reader can interpret it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: compound term scanner omits the number reader's magnitude suffix grammar
- confidence: sure

## Native digits in custom unit names are changed before suffix lookup
- where: packages/quantity/src/number.ts:91 (parseNumberIn)
- scenario: An Arabic unit field with a custom unit named and displayed as `و٢` can write `٥و٢` in `ar-EG`. Reading that text with `و٢` as the accepted unit changes the entire string to `5و2`, leaving no matching suffix. The field should read back 5.
- evidence: read
- severity: low
- fix:
- size: function
- cause: digit normalization also rewrites unit text
- confidence: sure

## Retagging drops prototype accessors that supply a tagged quantity's unit or display
- where: packages/quantity/src/quantity.ts:68 (retag)
- scenario: Adapt an existing measurement class to `Tagged` using an ordinary getter `get unit() { return 'mm'; }` along with its own `value` field. The documented accessors `unitOf(q)` and `unitOf(retag(q, 2))` return `'mm'` and `undefined` respectively. The mapped return type still declares `unit` as a string, and editing the value loses its unit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: object spread drops inherited data that the quantity contract reads
- confidence: sure

## Relative displays can truncate an exact whole-second offset one second early
- where: packages/quantity/src/kinds/time.ts:246 (relativeParts)
- scenario: Present `tag(4.1, relative({ thresholds: { second: 300 } }), 'min')` in English. The tagged offset is 246 seconds. Multiplication yields 245.99999999999997 and truncation displays `in 245 sec.`. An equivalent 246-second tag displays `in 246 sec.`. The live-change calculation uses the same conversion and also treats that exact boundary as still ahead.
- evidence: read
- severity: low
- fix:
- size: function
- cause: direct binary multiplication precedes truncation at a whole-unit boundary
- confidence: sure

## An instant wake can round back onto the old text when an origin is set
- where: packages/quantity/src/kinds/time.ts:174 (instantKind.nextChange)
- scenario: Use ISO seconds in UTC with `origin: Date.UTC(2026, 0, 1)`, a millisecond-tagged value of `-origin - 500`, and a positive rate of 1. The first new text is just after 499 ms of motion, when the epoch timestamp exceeds −1 ms. The scan adds about 10⁻⁹ ms of slack in epoch coordinates, which disappears when the caller adds the wait to the tagged value. Formatting the resulting timestamp of exactly −1 ms still gives `1969-12-31 23:59:59`.
- evidence: read
- severity: low
- fix: packages/quantity/src/kinds/instantChange.ts
- size: function
- cause: wake slack follows epoch magnitude while the caller advances in origin-relative quantity units
- confidence: sure

## Reading an ISO instant in minutes can commit the preceding second
- where: packages/quantity/src/kinds/time.ts:182 (instantKind.parse)
- scenario: Read `1970-01-01 00:00:02` with `instant({ iso: 'second', timeZone: 'UTC' })` and unit `min`. Parsing returns `0.03333333333333333`. Formatting that same quantity converts its shortest decimal back to `1999.9999999999998` milliseconds. Intl truncates it to 1999 ms and displays `1970-01-01 00:00:01` instead of preserving the committed second.
- evidence: read
- severity: low
- fix:
- size: function
- cause: parsing divides into a rounded quantity without ensuring the forward conversion remains in the displayed bucket
- confidence: sure

## Files read

packages/quantity/src/kinds/time.ts
packages/quantity/src/kinds/zoom.ts
packages/quantity/src/localized.ts
packages/quantity/src/memo.ts
packages/quantity/src/nextChange.ts
packages/quantity/src/number.ts
packages/quantity/src/pbt.fixture.ts
packages/quantity/src/places.ts
packages/quantity/src/present.ts
packages/quantity/src/quantity.ts

<!-- done: 6 findings, files read: 10 -->
