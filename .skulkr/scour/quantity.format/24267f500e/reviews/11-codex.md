## Relative countdowns can leave an old count displayed long after its boundary

- where: packages/quantity/src/kinds/time.ts:187 (relativeKind.nextChange)
- scenario: A tracked offset of 60 seconds decreasing at 0.001 seconds per second changes from “in 1 min.” to “in 59 sec.” as soon as it moves below 60. The fixed 0.001-second nudge is applied to the offset before converting it to elapsed time, so the readout waits a full second even though its initial value is exactly at the boundary. The same conversion delays the sign change at zero.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed offset epsilon divided by rate
- confidence: sure

## Instant fields accept combinations that throw when the readout renders

- where: packages/quantity/src/kinds/time.ts:38 (InstantDisplay)
- scenario: A caller starts with `instant({ fields: { dateStyle: 'medium' } })` and adds `hour: '2-digit'` to show the time. The declared fields accept both options together, but the DateTimeFormat constructor at line 82 throws. The fields type should reject mixing style shortcuts and individual components.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: incompatible date format options share one type
- confidence: sure

## The number parser accepts grouping separators inside an exponent

- where: packages/quantity/src/number.ts:172 (delocalized)
- scenario: In an English number field, typing `1e0,003` returns 1000. Localization strips the comma from the exponent as if it were grouping a standalone number, before the decimal grammar can reject the malformed exponent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: normalization ignores exponent context
- confidence: sure

## Retagging a class-based quantity drops its prototype-backed unit

- where: packages/quantity/src/quantity.ts:57 (retag)
- scenario: A measurement class with a numeric own `value` and a read-only prototype getter returning `'ms'` for `unit` satisfies Tagged. Its original unit is visible to unitOf, but after retagging, the object spread omits the getter and an instant readout interprets the new value in seconds. The returned type also still promises any class methods.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: shallow spread assumes plain records
- confidence: sure

## An unknown display still controls stacked rendering after its options are discarded

- where: packages/quantity/src/present.ts:138 (present)
- scenario: An app registers a decimal replacement that provides MathML. A document with an unregistered custom display carrying `form: 'stacked'` falls back to decimal, whose format and MathML functions receive a display without that option. The returned presentation nevertheless sets `stacked: true` from the unknown display and the renderer uses MathML in place of HTML.
- evidence: read
- severity: low
- fix:
- size: line
- cause: layout reads the unresolved display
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

<!-- done: 5 findings, files read: 9 -->
