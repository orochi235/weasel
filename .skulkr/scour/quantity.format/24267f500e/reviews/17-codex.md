## Relative displays silently ignore a year threshold

- where: packages/quantity/src/kinds/time.ts:214 (RelativeDisplay)
- scenario: Set `relative({ thresholds: { year: 10 } })` to prevent counts of 10 or more in the year display. The option type admits it under the documented takeover rule, but `counted` always returns years when it reaches the last unit, regardless of the threshold. The option should be excluded because there is no larger unit to take over.
- evidence: read
- severity: low
- fix: packages/quantity/src/kinds/time.ts
- size: design
- cause: terminal unit included in takeover options
- confidence: sure

## Retagging a quantity with a unit getter loses the unit at runtime

- where: packages/quantity/src/quantity.ts:68 (retag)
- scenario: Pass a class with an own numeric `value` and a prototype getter `get unit(): string { return 'ms'; }` to `retag`, which explicitly documents how it handles class instances. The original works as a millisecond quantity, but spreading drops the getter and the result has no unit at runtime even though its type promises `unit: string`. Presenting the result as a duration interprets 1000 as seconds rather than milliseconds. Retagging should preserve the readable quantity metadata.
- evidence: read
- severity: medium
- fix: packages/quantity/src/quantity.ts
- size: function
- cause: spread omits inherited quantity metadata
- confidence: sure

## Parsing and reformatting a minute-tagged instant can lose a second

- where: packages/quantity/src/kinds/time.ts:102 (epochMs)
- scenario: With `instant({ iso: 'second', timeZone: 'UTC' })`, parse `1970-01-01 00:00:20` using unit `min`, then present the result with the same display and unit. Parsing returns `20000 / 60000`, whose shortest decimal is `0.3333333333333333`. The conversion in `epochMs` expands that decimal to `19999.999999999998` milliseconds. Intl truncates it to 19999, so the result shows `00:00:19` instead of `00:00:20`. The same display should preserve the entered second.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/time.ts
- size: function
- cause: reverse unit conversion falls below the parsed whole millisecond
- confidence: sure

## A magnitude suffix works in a single unit term but fails in a compound value

- where: packages/quantity/src/number.ts:285 (numberStartsEndingAt)
- scenario: With `{ mm: 1, cm: 10 }`, `parseNumber('1k mm', units, 'en-US')` returns 1000, but adding a second term as `1k mm 5 cm` returns NaN instead of 1050. The compound scanner cannot find a number ending in `k` even though the shared number reader accepts the suffix. The documented magnitude shortcut should work in a term as it does for the same term on its own.
- evidence: read
- severity: medium
- fix: packages/quantity/src/number.ts
- size: function
- cause: compound scanner omits magnitude suffixes
- confidence: sure

## Replacing an infinity word can leave a stale literal type on one union branch

- where: packages/quantity/src/quantity.ts:36 (WithInfinity)
- scenario: Pass a display typed as `{ kind: 'duration'; infinity: 'never' } | { kind: 'decimal'; infinity: InfinityText }` to `withInfinity(display, 'unlimited')`. The broad decimal branch makes the assignability check pass for the whole union. After narrowing the result to `kind === 'duration'`, TypeScript still types its infinity word as `'never'` even though the function wrote `'unlimited'`. Each branch's infinity type should describe the new word.
- evidence: read
- severity: low
- fix: packages/quantity/src/quantity.ts
- size: design
- cause: widening check applies to the union as a whole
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

<!-- done: 5 findings, files read: 10 -->
