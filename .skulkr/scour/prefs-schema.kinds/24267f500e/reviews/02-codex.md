## Conditions descending into a custom-rendered list or map can throw
- where: packages/prefs-schema/src/holding.ts:70 (insideLeaf)
- scenario: A custom renderer registers a map-shaped leaf without an item, a shape supported by the condition walker and the value reader. A condition reads `settings.primary.enabled` and the schema lookup recurses into an undefined item, throwing on `leaf.kind`. The path should stay unseen and use the raw value.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing item guard
- confidence: sure

## A text-only overlay row can shadow a real setting
- where: packages/prefs-schema/src/holding.ts:110 (prefSchemaHolding)
- scenario: A panel has a label keyed `enabled` and its underlying schema has a boolean setting at `enabled` with default true. A bare condition on that path reads undefined on empty values, and the condition checker sees a valueless label. The label holds no value, so the underlying setting should answer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lookup treats valueless rows as value owners
- confidence: sure

## Clearing a nonexistent nested field can delete a scalar sibling value
- where: packages/prefs-schema/src/object.ts:46 (withField)
- scenario: An object holds `{ nib: 4, width: 2 }`. Clearing `nib.angle` has nothing to clear, yet the helper replaces the scalar with an empty temporary object, prunes it and returns `{ width: 2 }`. The existing `nib` value should survive clearing a field it does not hold.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clearing creates and prunes an artificial branch
- confidence: sure

## A condition can see a default while a clearable number is blank
- where: packages/prefs-schema/src/judge.ts:165 (unsetValue)
- scenario: A clearable number field with default 4 is cleared in a params surface. The display helper shows it as blank, but a condition evaluated via prefReader still sees 4. A condition on the cleared field should observe the same absence as the control.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: condition reader bypasses clearable display semantics
- confidence: sure

## Conditions fill in fields for scalar values whose controls show blank
- where: packages/prefs-schema/src/judge.ts:135 (fieldValue)
- scenario: An object leaf accepts a stored scalar such as `"medium"` and has no `fromScalar`. Its default object has `width: 2`. The form shows its Width field blank, as PrefObject documents, but a condition on `stroke.width` sees 2 because the reader uses the base intended for writes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: field reader reuses the object edit base
- confidence: sure

## A fallback schema's split value ignores an overlay selector
- where: packages/prefs-schema/src/judge.ts:94 (prefReader)
- scenario: The underlying schema defines `mode` defaulting to `"a"` and a split `gap` with 1 for `a` and 4 for `b`. The overlay defines `mode` defaulting to `"b"` and leaves `gap` to the underlying schema. With empty values, a condition reading `mode` sees `b`, but a condition reading `gap` sees 1. Selector reads should use the same overlay precedence as direct reads.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback reader resolves selectors in isolation
- confidence: sure

## Dots in user-entered map keys make their values unreadable to conditions
- where: packages/prefs-schema/src/judge.ts:147 (entryAt)
- scenario: A map edited in the UI holds `{ "en.US": true }`. A condition on `locales.en.US` reads undefined because the reader looks for a key `en` and then a field `US`. The editor accepts arbitrary string keys, so there should be a way to address that entry from the root.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/holding.ts
- size: design
- cause: map keys and dotted path separators share a representation
- confidence: sure

## A malformed group default silently discards the caller's override
- where: packages/prefs-schema/src/params.ts:140 (defaultsIn)
- scenario: A JSON defaults file supplies `{ "look": false }` for a `look` group containing boolean params. Recursion treats the scalar as if no override were supplied and returns each child's default. The API promises to throw for a default of the wrong type.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: group overrides are recursed into without checking their shape
- confidence: sure

## PrefValueOf types encoded settings as their displayed choices
- where: packages/prefs-schema/src/paths.ts:53 (PrefValueOf)
- scenario: A boolean pref uses an encoding that writes `"italic"` or `"normal"`. The store retains that string, but its typed getter promises a boolean and its typed setter rejects the stored string. An encoded enum storing dash arrays has the same problem with its option-string type. The store's type should describe the value it actually reads and writes.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: value inference ignores encodings
- confidence: sure

## A missing collection entry can satisfy a condition through its encoder
- where: packages/prefs-schema/src/judge.ts:150 (entryAt)
- scenario: A list item is an encoded toggle whose decoder treats absence as on, for example `stored => stored !== 'off'`. When the list is empty, `prefReader` returns undefined for `items.0`, but `prefJudge` still decodes it as true because the schema describes the item at that path. There is no row whose value could be on.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/shown.ts
- size: design
- cause: missing entry and an existing entry with an unset value are indistinguishable during decoding
- confidence: sure

## Store value types omit undefined for valid unset numbers and enums
- where: packages/prefs-schema/src/paths.ts:52 (PrefValueOf)
- scenario: A number starts auto with `auto: { on: true }` and no computed value, or an enum declares `default: undefined` without `clearable`. The store can return undefined for either, but the type rules only add undefined for `clearable: true`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: value inference treats clearability as the only source of absence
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
packages/prefs-schema/src/params.ts
packages/prefs-schema/src/paths.ts

<!-- done: 11 findings, files read: 12 -->
