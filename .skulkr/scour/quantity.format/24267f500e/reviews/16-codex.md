## Compound amounts reject magnitude suffixes that work in single terms

- where: packages/quantity/src/number.ts:285 (numberStartsEndingAt)
- scenario: With `{ mm: 1, cm: 10 }` in en-US, `parseNumber('1kmm', units, 'en-US')` reads 1000, but adding a second valid term as `1kmm 5cm` yields NaN instead of 1050. The backward scanner stops at the `k` before the first unit and never hands that term to the same number reader that accepts it on its own.
- evidence: read
- severity: medium
- fix: packages/quantity/src/number.ts
- size: function
- cause: compound scanner omits magnitude suffixes from the number grammar
- confidence: sure

## Adding an infinity word can leave it inaccessible through the result type

- where: packages/quantity/src/quantity.ts:36 (WithInfinity)
- scenario: `const display = withInfinity(decimal(), 'unlimited')` works for formatting, but `display.infinity` is a type error even though the helper always adds that property. This also affects the documented `withInfinity(unit('ms'), 'never')` call when the caller reads the configured word back.
- evidence: read
- severity: low
- fix: packages/quantity/src/quantity.ts
- size: design
- cause: the branch for a display with no declared infinity property returns its original type
- confidence: sure

## ISO instant options accept localized fields that have no effect

- where: packages/quantity/src/kinds/time.ts:58 (InstantDisplay)
- scenario: `instant({ iso: 'date', fields: { hour: '2-digit', minute: '2-digit' } })` typechecks even though the caller has requested both a date-only ISO representation and explicit time fields. Formatting silently drops the time fields. The localized-fields and ISO variants can reject the conflicting settings at compile time.
- evidence: read
- severity: low
- fix: packages/quantity/src/kinds/time.ts
- size: design
- cause: ISO and localized options share a single object type
- confidence: sure

## Retagged class values can lose the unit the result type still promises

- where: packages/quantity/src/quantity.ts:68 (retag)
- scenario: In the class usage covered by `retag.test.ts`, make the unit a read-only computed property with `get unit() { return 'ms' as const; }` and keep `value` as a constructor property. Retagging a value from 1000 to 2000 produces an object with only `value`, while `Retagged` still types its unit as `'ms'`. Presenting it as a duration now interprets 2000 as seconds instead of two seconds.
- evidence: read
- severity: medium
- fix: packages/quantity/src/quantity.ts
- size: function
- cause: object spread skips prototype accessors for the tagged fields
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

<!-- done: 4 findings, files read: 10 -->
