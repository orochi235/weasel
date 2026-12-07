## An object switch stops working when its field is placed in a section
- where: packages/prefs-schema/src/status.ts:149 (leafWalk.members)
- scenario: Give the `stroke` object `enableIf: { path: 'stroke.on' }` and place its `on` checkbox inside an unconditional section of its children. With `stroke.on` false, the walk gives the section the object's disabled status, and the section cannot spare `stroke.on`. The checkbox becomes unusable. Moving it directly into the object keeps it enabled, even though the section contributes nothing to the value path. The single-path lookup has the same problem.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/statusAt.ts
- size: function
- cause: section descent replaces the enclosing switch owner with an inherited disabled status
- confidence: sure

## Sparing a switch inside a list or map also enables its unrelated fields
- where: packages/prefs-schema/src/statusAt.ts:167 (statusInside)
- scenario: A group's `enableIf` reads `rows.0.on`, where `rows` is a list of objects with `on` and `gain` fields. With the checkbox off, the lookup correctly spares `rows` on the way to the switch, but returns enabled for `rows.0.gain` and for fields of other entries. Only the route to `rows.0.on` should stay enabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collection descent drops the carried switch owner
- confidence: sure

## Pruned groups and sections still appear in the status sets
- where: packages/prefs-schema/src/status.ts:162 (leafWalk.section)
- scenario: Apply conditions to a disabled section whose only child fails `showIf`, with default options. The section is absent from `shown`, but its section path stays in `disabled`. A disabled non-root group behaves the same way. With `keepHidden` and an initially empty group or section, a failed `showIf` likewise leaves a `hidden` path for a node absent from `shown`, contrary to the documented scope of that set.
- evidence: read
- severity: low
- fix:
- size: function
- cause: empty-container pruning runs after recording its status
- confidence: sure

## A condition on one union variant disables the same field in other list entries
- where: packages/prefs-schema/src/status.ts:118 (leafWalk.inside)
- scenario: A list item's union has linear and radial variants, each with an `angle` field. Only linear has `angle.enableIf: { path: 'editing' }`. With editing off, the bulk pass records `fills.*.angle` as disabled because its synthetic item tag tests all pass through the deferred judge. The radial entry's own pass emits no disabled mark for its angle, but the UI combines the passes with OR, so that entry still cannot edit its angle. The same contamination affects keep-hidden and active marks.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/entry.ts
- size: design
- cause: variant-specific status is flattened into unconditional wildcard paths
- confidence: sure

## Conditions on a union variant's object never reach its fields
- where: packages/prefs-schema/src/status.ts:124 (leafWalk.inside)
- scenario: Give the selected linear variant object `enableIf: { path: 'editing' }` and an unconditional angle field. With editing off, both the bulk walk and `prefStatusAt` leave the angle enabled. A variant is declared as a `PrefObject`, and the condition checker visits the variant node itself, but the status code walks its children using the union as their owner. A variant's `showIf` is skipped for the same reason.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/statusAt.ts
- size: function
- cause: both walkers skip the variant node's own status
- confidence: sure

## A dotted union discriminator selects different variants in the picker and the status walk
- where: packages/prefs-schema/src/statusAt.ts:117 (prefHeldVariants)
- scenario: Use `tag: 'fill.kind'` and a value with the own property `'fill.kind': 'radial'`. `prefVariantOf` recognizes radial, as does the picker. The synthetic condition reads a nested `fill.kind` path instead of that property and names no variant. A failed enable condition on a same-named linear field can then disable the visible radial field in the bulk pass.
- evidence: read
- severity: low
- fix:
- size: design
- cause: discriminator is a literal property for selection and a dotted path for status
- confidence: sure

## An accepted unit precision can crash the number field
- where: packages/prefs-schema/src/unit.ts:110 (resolvePrefUnit)
- scenario: Enter 101 in the prefs schema editor's Unit places field. It accepts every nonnegative integer and stores 101. A finite stored number then throws a RangeError in `toDisplay` when the number field renders, and the unit's `format` also throws through `formatUnit`. The editor should reject unsupported precision and the resolver should handle it consistently for existing schemas.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/UnitAttr.tsx
- size: function
- cause: schema precision reaches toFixed without a range check
- confidence: sure

## Decimal unit conversion can store the wrong value after canceling an offset
- where: packages/prefs-schema/src/unit.ts:87 (storedOf)
- scenario: With scale 1 and offset -10000, call `fromDisplay(10000.000000000001)`. All operands are short decimals within the helper's 12-place cutoff. Binary subtraction produces about 1.819e-12, and rounding that to 12 places stores 2e-12. The promised decimal calculation yields 1e-12.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounding after binary cancellation cannot recover the decimal result
- confidence: sure

## Files read

packages/prefs-schema/src/status.ts
packages/prefs-schema/src/statusAt.ts
packages/prefs-schema/src/testing/pbt.fixture.ts
packages/prefs-schema/src/union.ts
packages/prefs-schema/src/unit.ts
<!-- done: 8 findings, files read: 5 -->
