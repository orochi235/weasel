## A group gate disables its own switch when the switch is in a subgroup

- where: packages/prefs-schema/src/status.ts:275 (group)
- scenario: A group with `enableIf` reading `advanced.on` contains an `advanced` subgroup with an initially false `on` checkbox. The subgroup receives the disabled status directly, so the checkbox cannot turn the group back on. The switch exemption works if the checkbox sits directly under the gated group.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/statusAt.ts
- size: design
- cause: group traversal drops the switch owner at subgroup boundaries
- confidence: sure

## Status lookup uses declaration order when union variants disagree

- where: packages/prefs-schema/src/statusAt.ts:207 (ownerInside)
- scenario: A list has two object variants that both declare `width`. A failing root condition disables width only in the first variant. For `rows.*.width` the schema walk leaves width enabled because the variants disagree, while `prefStatusAt` reports it disabled because the first variant supplies an owner. Reordering the variants changes the lookup answer.
- evidence: read
- severity: medium
- size: function
- cause: ambiguous variant lookup returns the first match
- confidence: sure

## A nested collection loses root-dependent marks when its outer variant is selected

- where: packages/prefs-schema/src/status.ts:322 (applyPrefEntryConditions)
- scenario: A list's item is a union. Both variants contain a nested list `stops` with a `color` field, but only variant A disables color when the root's `editing` flag is off. The schema pass leaves `rows.*.stops.*.color` unmarked because B disagrees. Applying entry conditions to an A row reaches the nested list with the always-true judge, so the root condition still produces no mark. Applying entry conditions to a stop also skips the root condition, leaving the field enabled.
- evidence: read
- severity: medium
- size: function
- cause: entry traversal defers root conditions along with nested item conditions
- confidence: sure

## Entry conditions drop an alias target's status inside a selected variant

- where: packages/prefs-schema/src/status.ts:322 (applyPrefEntryConditions)
- scenario: Two variants of a list item expose the same shortcut field as aliases to different root actions. The A target is disabled and the B target is enabled. The schema pass cannot mark the common shortcut as disabled because the variants disagree. Applying entry conditions to an A item constructs its walk without an alias schema, so the shortcut stays enabled even though its target is disabled.
- evidence: read
- severity: medium
- size: design
- cause: per-entry walk lacks alias resolution context
- confidence: sure

## Unit formatting and numeric display round the same decimal differently

- where: packages/prefs-schema/src/unit.ts:145 (resolvePrefUnit)
- scenario: A unit with scale 1 and two places displays a stored value of 1.005 as numeric 1 through `toDisplay` and as text `1.01` through `format`. A control using the numeric display and a readout using the formatter show different amounts for the same preference.
- evidence: read
- severity: low
- size: function
- cause: binary toFixed rounding and decimal Intl rounding are used on separate paths
- confidence: sure

## Property fixtures generate invalid values for unions with dotted tags

- where: packages/prefs-schema/src/testing/pbt.fixture.ts:239 (valueOf)
- scenario: A union with the documented tag `paint.type` and a `linear` variant gets a generated value with the literal key `'paint.type'` instead of `{ paint: { type: 'linear' } }`. `prefVariantOf` cannot select the generated variant, while the fixture's own `admits` accepts the malformed value and rejects a correctly nested non-default value.
- evidence: read
- severity: low
- size: function
- cause: fixture generation and validation treat dotted tags as literal keys
- confidence: sure

## Files read

packages/prefs-schema/src/status.ts
packages/prefs-schema/src/statusAt.ts
packages/prefs-schema/src/testing/pbt.fixture.ts
packages/prefs-schema/src/union.ts
packages/prefs-schema/src/unit.ts

<!-- done: 6 findings, files read: 5 -->
