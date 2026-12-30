## Magnitude suffixes stop working when a measurement gets a second term
- where: packages/quantity/src/number.ts:251 (compoundTermsOf)
- scenario: With `{ ft: 12, in: 1 }` in `en-US`, `parseNumber('1kft', units, 'en-US')` reads as 12,000 inches. Appending ` 3in` returns NaN instead of 12,003. The compound scanner cannot start a number ending in `k`, although the number reader it delegates to accepts that suffix.
- evidence: read
- severity: low
- fix:
- size: function
- cause: compound scanning omits the magnitude suffix grammar
- confidence: sure

## An instant wake can land on the unchanged side when its origin is far from the displayed date
- where: packages/quantity/src/kinds/time.ts:174 (instantKind.nextChange)
- scenario: Use `instant({ iso: 'second', timeZone: 'UTC', origin: Date.UTC(2026, 0, 1) })` with an `ms`-tagged value of `-origin - 1500` moving at +1 ms per second. The first change is just after epoch millisecond −1001 because Intl truncates toward zero. The scan returns about 499 seconds plus a nanosecond-scale margin, but adding that wait to the original offset rounds to exactly `-origin - 1001`. The readout still shows `1969-12-31 23:59:58` at its scheduled wake. Recomputing from that offset can yield another delay too small to move the value.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantChange.ts
- size: function
- cause: wake margin is scaled to epoch milliseconds instead of the moving offset
- confidence: sure

## A union display can retain a false literal infinity word after replacement
- where: packages/quantity/src/quantity.ts:36 (WithInfinity)
- scenario: Pass a display typed as `{ kind: 'decimal'; infinity: 'never' } | { kind: 'integer' }` to `withInfinity(d, 'unlimited')`. Since `infinity` is absent from the union's common keys, the result is typed as the original union. After narrowing to the decimal branch, TypeScript accepts its infinity word as the literal `'never'`, while the actual value is `'unlimited'`.
- evidence: read
- severity: low
- fix:
- size: design
- cause: infinity-key test does not distribute over union members
- confidence: sure

## Zoom readouts switch to English when a localized percentage becomes a multiplier
- where: packages/quantity/src/kinds/zoom.ts:51 (zoomKind.speak)
- scenario: A French zoom control using `present(2.05, zoom(), { locale: 'fr-FR' })` gets a French spoken percentage. At 2.1 the speech becomes `2,1 times` instead of `2,1 fois`. The multiplier branch localizes the digits and hard-codes the English word.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: English multiplier word bypasses locale
- confidence: sure

## Retagging drops an inherited unit that the return type still promises
- where: packages/quantity/src/quantity.ts:68 (retag)
- scenario: A measured-value class with an own numeric `value` and a prototype getter `get unit() { return 'ms' as const; }` satisfies `Tagged`. An editor calling `retag(q, 2000)` gets a result typed with `unit: 'ms'`, but the spread drops the getter. A duration readout then interprets the edited 2,000 milliseconds as 2,000 seconds. Class instances are an explicitly documented use of `retag`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: object spread drops inherited tags while the mapped type retains their keys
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
