## A switch inside a collection entry leaves the whole collection enabled
- where: packages/prefs-schema/src/status.ts:111 (leafWalk.inside)
- scenario: A disabled group has `enableIf: { path: 'rows.0.on' }` and contains a list `rows` with an object item containing `on` and `size`. With the first row's switch off, the list is spared on the way to the switch. The walk drops the switch constraint when it enters the list, so both rows' `size` fields and the second row's `on` remain enabled. Only the first row's switch and its containers should be spared.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/statusAt.ts, packages/ui/src/components/Prefs/entry.ts
- size: design
- cause: collection traversal loses the inherited switch constraint
- confidence: sure

## An inner enable condition is lost when two switches pass through the same object
- where: packages/prefs-schema/src/statusAt.ts:81 (prefSwitchOf)
- scenario: A group is disabled by `opts.inner.on`, and its object leaf `opts` is disabled by `opts.inner.ready`. When both flags are false, `inner` is spared on the way to both flags. Its owner receives only the group's constraint, so `inner.on` becomes enabled despite the failed `opts.enableIf`, which only spares `ready`. Both the walk and the point lookup make this error.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/status.ts
- size: design
- cause: one switch owner replaces multiple applicable constraints
- confidence: sure

## Empty groups and sections leave marks after being pruned
- where: packages/prefs-schema/src/status.ts:164 (leafWalk.section)
- scenario: Apply conditions with `keepHidden: true` and default `keepEmpty` to a section schema containing an empty subsection whose `showIf` fails. The subsection is removed from `shown`, but its path remains in `hidden`, which promises to name nodes retained in `shown`. A failed `enableIf` also leaves a stale disabled mark when a subsection loses all its children. The group walk at line 213 does the same for non-root groups.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: group and section marks are committed before the empty-node checks
- confidence: sure

## A disabled field in one union variant disables its namesake in other collection entries
- where: packages/prefs-schema/src/status.ts:120 (leafWalk.inside)
- scenario: A list item is a union with variants `linear` and `radial`, both with an `angle` field. Only the linear field has a root-level `enableIf`, which fails. The schema pass cannot select one variant for `fills.*`, so it emits `fills.*.angle` from the linear variant. The renderer applies that mark to the radial entry too, even though the radial field has no enable condition. Conversely, a root-conditioned active action can light up an action with the same path in another variant.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/entry.ts
- size: design
- cause: variant-specific marks are merged into unconditional wildcard marks
- confidence: sure

## A unit can display a suffix that parses back as a different unit
- where: packages/prefs-schema/src/unit.ts:141 (prefUnit)
- scenario: `prefUnit(METRIC_MM, 'cm', { suffix: 'mm' })` builds a display in centimeters with the requested custom suffix. Its format prints stored 20 as `2mm`. When the unit table loop reaches the actual `mm` entry, it overwrites the suffix's identity mapping with 0.1. Typing the formatted text back stores 2 instead of 20. The suffix needs one unambiguous meaning or the conflicting options need to be rejected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the unit table overwrites the display suffix mapping
- confidence: sure

## Short decimal affine conversions keep cancellation error
- where: packages/prefs-schema/src/unit.ts:86 (storedOf)
- scenario: With scale `0.015625` and offset `-15625000`, type `1000000000.000001`. Exact decimal arithmetic stores `0.000000015625`. At this magnitude the binary input's fractional part is `0.00000095367431640625`, so multiplication and subtraction leave about `0.000000014901` even after the 12-place cleanup. All three operands meet the function's short-decimal criterion.
- evidence: read
- severity: low
- fix:
- size: function
- cause: decimal rounding runs after binary cancellation
- confidence: sure

## The fixture skips object fields grouped under a section
- where: packages/prefs-schema/src/testing/pbt.fixture.ts:198 (fieldsAdmit)
- scenario: Give the fixture an object whose `children` contain a section `appearance` with a numeric `width` member. `admits` accepts `{ width: 'wrong' }` because it looks for an `appearance` value instead of checking `width`. Likewise, `fieldsOf` at line 242 treats the section as a leaf with an undefined default, so it never generates a width. The same helpers are used for union variants.
- evidence: read
- severity: low
- fix:
- size: function
- cause: section entries are cast to leaves instead of flattened
- confidence: sure

## The fixture throws on valid number leaves with large one-sided bounds
- where: packages/prefs-schema/src/testing/pbt.fixture.ts:209 (valueOf)
- scenario: Pass a number leaf with minimum `2000000`, default `2000000`, and no maximum. The generator uses `min: 2000000, max: 1000000` for `fc.double`, which rejects inverted bounds. The symmetric case occurs with an unbounded minimum and maximum below `-1000000`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the arbitrary's fallback bounds ignore the declared bound
- confidence: sure

## The fixture's list equality can miss lost entries
- where: packages/prefs-schema/src/testing/pbt.fixture.ts:250 (sameValue)
- scenario: If repair or storage replaces a one-element list such as `[5]` with a sparse array of length one, checks that put the repaired value first pass because `every` skips the hole. Reversing the arguments fails, so the same helper can give opposite answers for the same pair.
- evidence: read
- severity: low
- fix:
- size: line
- cause: list comparison skips missing indices in the first operand
- confidence: sure

## Section status paths collide with legal value paths
- where: packages/prefs-schema/src/statusAt.ts:31 (prefSectionPath)
- scenario: A section schema contains a subsection keyed `look` and a separate numeric leaf keyed `#look`. When the subsection's enable condition fails, its mark is `#look`, so a consumer checking the numeric leaf's path also disables that leaf. The same naming problem affects hidden marks. The schema permits the leaf key and the function promises a section path that cannot match a value path.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/status.ts
- size: design
- cause: the section prefix is legal in an unescaped value path
- confidence: sure

## Point status misreads map entries whose keys contain dots
- where: packages/prefs-schema/src/statusAt.ts:164 (statusInside)
- scenario: In a map named `regions`, add key `us.east` in MapEditor. The object item has a field `on` disabled by a root flag. The schema walk marks `regions.*.on`, but `prefStatusAt(schema, 'regions.us.east.on', holds)` splits the key after `us` and looks for field `east.on`. It returns the enabled item's status instead of the disabled field's.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/judge.ts, packages/ui/src/components/Prefs/renderLeaf.tsx
- size: design
- cause: literal map keys share the dotted path delimiter
- confidence: sure

## The string fixture generates and admits values above the leaf's length limit
- where: packages/prefs-schema/src/testing/pbt.fixture.ts:170 (admits)
- scenario: For a string leaf with default `''` and `maxLength: 2`, `admits` accepts `'abc'` and `valueOf` can generate it at line 218. The repair contract truncates that value to `'ab'`. A repair property using the fixture can accept a missed truncation or treat a correct truncation as changing a valid value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: string fixture ignores the schema's length limit
- confidence: sure

## Variant status selection reads a dotted tag differently from the union picker
- where: packages/prefs-schema/src/statusAt.ts:117 (prefHeldVariants)
- scenario: Define a union with tag `'paint.type'` and default `{ 'paint.type': 'radial' }`. The picker and `prefVariantDefault` use that field literally. The status code instead asks the judge about `fill.paint.type`, which looks through nested properties. It finds no tag and collects marks from both variants, so an `angle` disabled only in the linear variant is also disabled in the radial variant.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/union.ts, packages/prefs-schema/src/judge.ts
- size: design
- cause: a literal discriminator key is interpolated into a dotted condition path
- confidence: sure

## Files read

packages/prefs-schema/src/status.ts
packages/prefs-schema/src/statusAt.ts
packages/prefs-schema/src/testing/pbt.fixture.ts
packages/prefs-schema/src/union.ts
packages/prefs-schema/src/unit.ts
<!-- done: 13 findings, files read: 5 -->
