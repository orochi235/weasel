## A map lookup skips present keys between the longest and shortest candidates
- where: packages/prefs-kernel/src/holding.ts:113 (prefEntrySplits)
- scenario: Give a map's object item boolean fields keyed `active`, `region.active`, and `office.region.active`. Store only the entry `east.office` with `region.active` set to true. Reading `locales.east.office.region.active` tries the absent keys `east.office.region` and `east`, then returns undefined. The present middle key `east.office` has a declared field for the remaining path and should return true.
- evidence: read
- severity: medium
- size: function
- cause: candidate enumeration retains only two endpoints
- confidence: sure

## A map key ending in a dot adds a spurious step to its escaped path
- where: packages/prefs-kernel/src/holding.ts:121 (prefPathSteps)
- scenario: A map with an entry named `office.` has a switch at `presets.office\..on`. The split yields an empty step between the escaped key and `on`, because the zero-width branch matches between the escaped dot and the actual separator. The status walk's wildcard path `presets.*.on` then fails to match the switch and can disable the control needed to enable the group.
- evidence: read
- severity: low
- size: function
- cause: empty-step detection treats escaped dots as separators
- confidence: sure

## Conditions see the untrimmed string even when the control trims it
- where: packages/prefs-kernel/src/judge.ts:196 (shownValue)
- scenario: Render a `PrefsForm` with a string leaf whose `maxLength` was reduced to 4 and whose existing value is `Draft`. The control shows `Draf` through `prefStringHeld`, but a condition `{ path: 'name', is: 'Draf' }` evaluates false against the untrimmed value.
- evidence: read
- severity: medium
- size: line
- cause: the condition reader skips the string length normalization
- confidence: sure

## A nested union can change the tag read for its enclosing union
- where: packages/prefs-kernel/src/judge.ts:166 (fieldValue)
- scenario: An outer union uses `paint.type` as its tag and its `linear` variant describes `paint` as an inner union using `kind` as its tag. With stored `{ paint: { type: 'linear', kind: 'legacy' } }`, the outer picker selects `linear`. If the inner union falls back to `{ kind: 'solid', type: 'solid' }`, a condition on the outer tag `paint.type` instead reads `solid`. The condition should see the tag the outer picker used.
- evidence: read
- severity: low
- size: line
- cause: the union reader sends its tag path through variant field normalization
- confidence: sure

## Files read

packages/prefs-kernel/src/helpers.ts
packages/prefs-kernel/src/helpers.typetest.ts
packages/prefs-kernel/src/holding.ts
packages/prefs-kernel/src/host.ts
packages/prefs-kernel/src/index.ts
packages/prefs-kernel/src/internal.ts
packages/prefs-kernel/src/judge.ts

<!-- done: 4 findings, files read: 7 -->
