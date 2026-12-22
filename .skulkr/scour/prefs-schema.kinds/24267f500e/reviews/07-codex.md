## Conditions cannot read fields under dotted map keys
- where: packages/prefs-schema/src/judge.ts:169 (entryAt)
- scenario: A map of objects holds an entry keyed by 'example.com' with an enabled field. Reading hosts.example.com.enabled splits at 'example', so the value is missing even though prefLeavesHolding resolves the entry and field.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/holding.ts, packages/prefs-schema/src/judge.ts
- size: function
- cause: schema lookup and value lookup split map paths differently
- confidence: sure

## Clearing a missing nested field deletes its existing empty parent
- where: packages/prefs-schema/src/object.ts:53 (withField)
- scenario: Clearing nib.angle from { nib: {}, width: 2 } returns { width: 2 }. The documented missing-field behavior preserves the existing value because no angle was present to clear.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/object.ts
- size: function
- cause: empty parents are pruned even when the field was already absent
- confidence: sure

## Dotted union tags prevent variant-specific field decoding
- where: packages/prefs-schema/src/holding.ts:80 (insideLeaf)
- scenario: A union uses the documented tag 'paint.type'. The active linear variant stores an encoded toggle as 'on'. The holder records the dotted tag and the shown reader checks it as a literal property on the union value. The reader returns 'on', so a condition asking whether the toggle is true fails.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/shown.ts
- size: line
- cause: variant guard reads a dotted tag as one property
- confidence: sure

## Union value types require a literal dotted tag property
- where: packages/prefs-schema/src/paths.ts:103 (PrefHeldValueOf)
- scenario: For a literal union with tag 'paint.type' and variant 'linear', prefVariantDefault writes { paint: { type: 'linear' } }. PrefValueOf requires { 'paint.type': 'linear' }, rejecting the runtime representation and accepting the flat form that prefVariantOf cannot resolve.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/paths.ts
- size: line
- cause: literal tag mapping skips dotted field nesting
- confidence: sure

## Dotted keys in scalar maps resolve as paths into nonexistent fields
- where: packages/prefs-schema/src/holding.ts:108 (prefEntrySplit)
- scenario: A map of encoded toggles contains the entry 'example.com'. The holder interprets hosts.example.com as a field 'com' of entry 'example', finds no field on the toggle, and leaves the value undescribed. The entry's condition and status cannot use its declared item schema.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/holding.ts, packages/prefs-schema/src/judge.ts
- size: function
- cause: scalar maps use the list-index path split
- confidence: sure

## Schema placement can split items sharing a stored order key
- where: packages/prefs-schema/src/order.ts:35 (resolveOrder)
- scenario: With items ['a1', 'b1', 'a2'], keys taken from the first character, stored ['a'], and missing 'schema', the function emits ['a1', 'b1', 'a2']. The public contract says a stored key puts its items together, but the insertion of b1 splits the a group.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/order.ts
- size: design
- cause: missing items are inserted at raw indices inside stored groups
- confidence: sure

## Builder-made encoded leaves expose the control type as their stored type
- where: packages/prefs-schema/src/paths.ts:91 (PrefHeldValueOf)
- scenario: A caller builds an Italic toggle with pref.boolean and an encoding that writes 'italic', as in packages/routing/src/menus/resolveMenu.test.ts. The builder's return type has optional encoding, so PrefValueOf takes the boolean branch. A typed reader then exposes a boolean where storage holds a string, and a typed write rejects the encoded value.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/build.ts, packages/prefs-schema/src/paths.ts
- size: design
- cause: builders erase encoding presence and the conditional requires it
- confidence: sure

## Widened enums can return undefined through a string-only value type
- where: packages/prefs-schema/src/paths.ts:87 (PrefUnsetValueOf)
- scenario: A function returns a PrefEnum<'basic' | 'advanced'> with no clearable flag and default undefined, a supported unset enum. The caller uses the returned leaf in a group. Reading it before a value is stored gives undefined, but the schema-derived value type excludes undefined because the declared default is a union containing undefined.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/paths.ts
- size: line
- cause: unset inference checks for an exactly undefined default
- confidence: sure

## Files read

packages/prefs-schema/src/holding.ts
packages/prefs-schema/src/index.ts
packages/prefs-schema/src/internal.ts
packages/prefs-schema/src/judge.ts
packages/prefs-schema/src/label.ts
packages/prefs-schema/src/leafValue.ts
packages/prefs-schema/src/list.ts
packages/prefs-schema/src/map.ts
packages/prefs-schema/src/number.ts
packages/prefs-schema/src/object.ts
packages/prefs-schema/src/order.ts
packages/prefs-schema/src/params.ts
packages/prefs-schema/src/paths.ts

<!-- done: 8 findings, files read: 13 -->
