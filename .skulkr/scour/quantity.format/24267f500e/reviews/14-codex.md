## Compound amounts reject magnitude suffixes that the same unit accepts on its own
- where: packages/quantity/src/number.ts:285 (numberStartsEndingAt)
- scenario: With `{ mm: 1, cm: 10 }` in `en-US`, `parseNumber('1kmm', units, 'en-US')` returns 1000, but `parseNumber('1kmm 5cm', units, 'en-US')` returns NaN instead of 1050. Adding a second measurement term makes the first term's numeric spelling invalid.
- evidence: read
- severity: medium
- fix: packages/quantity/src/number.ts
- size: function
- cause: compound scanning omits the magnitude suffix recognized by the number parser
- confidence: sure

## Retagging a class-backed quantity drops its unit and display
- where: packages/quantity/src/quantity.ts:68 (retag)
- scenario: Pass an instance of `class Length { value = 12; get unit() { return 'in'; } }` to `retag(length, 24)`. It satisfies `Tagged` and `unitOf(length)` returns `'in'`, but `unitOf(retag(length, 24))` returns undefined because the getter lives on the prototype. The result should be plain data carrying the original unit, as promised by the documented class-instance case.
- evidence: read
- severity: low
- fix: packages/quantity/src/quantity.ts
- size: function
- cause: object spread omits inherited quantity metadata
- confidence: sure

## Parsing localized digits also rewrites digits in unit symbols
- where: packages/quantity/src/number.ts:91 (parseNumberIn)
- scenario: Give an Arabic square-metre field the suffix table `{ 'م٢': 1 }` and enter `٣ م٢` in `ar-EG`. The parser changes it to `3 م2` before matching the suffix, so it returns NaN instead of 3. The same issue affects the text a unit display writes with that suffix.
- evidence: read
- severity: low
- fix: packages/quantity/src/number.ts
- size: function
- cause: digit normalization runs across unit names as well as numeric tokens
- confidence: sure

## A localized midnight can be parsed as the end of its date
- where: packages/quantity/src/kinds/time.ts:179 (instantKind.parse)
- scenario: Use `sv-SE` with `instant({ timeZone: 'UTC', fields: { dateStyle: 'short', timeStyle: 'short', hourCycle: 'h24' } })`. Where Intl writes midnight on January 1 as `2026-01-01 24:00`, entering that display's own text returns midnight on January 2. ISO interprets 24:00 as the end of January 1, while the selected Intl clock uses it for hour zero on January 1.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantParse.ts
- size: function
- cause: bare ISO syntax takes precedence over the active localized clock
- confidence: likely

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

<!-- done: 4 findings, files read: 10 -->
