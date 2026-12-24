## An extra metadata field makes an operator-free condition true even when the value is false

- where: packages/prefs-schema/src/condition.ts:120 (testHolds)
- scenario: Pass a variable inferred from `{ path: 'enabled', description: 'Master switch' }` to `prefConditionHolds`. The variable is structurally assignable to `PrefCondition`. A reader returning false should make the operator-free test fail, but the metadata counts as an operator and the function falls through to true. The same object also fails `isPrefCondition`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: operator detection counts unrelated enumerable keys
- confidence: sure

## Enum builders lose the stored-value type when the caller supplies the option type explicitly

- where: packages/prefs-schema/src/build.ts:81 (pref.enum)
- scenario: Call `pref.enum<'normal' | 'italic'>('Style', 'normal', ['normal', 'italic'], { encoding: { read: () => 'normal', write: v => v === 'italic' ? 1 : 0 } })`. The leaf carries the encoder at runtime, but the omitted second type argument uses its default, where `encoding` is optional. `PrefValueOf` consequently describes the stored value as the display strings and rejects the numeric values produced by the encoder. The same loss occurs with `pref.ramp` when its first type argument is supplied explicitly.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: defaulted type argument widens the storage options
- confidence: sure

## A nested update turns an existing list value into a plain object

- where: packages/prefs-schema/src/helpers.ts:288 (writeAt)
- scenario: Call `nestPrefValues({ stops: [10, 20], 'stops.1': 30 })` with a list value and a dotted update to its second entry. The copy meant to protect the input uses object spread, yielding `{ stops: { 0: 10, 1: 30 } }`. The list should still be an array, with the original input unchanged. A list control or operator-free condition now receives a map-shaped value.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: object spread erases the array shape
- confidence: sure

## Explicitly unset combinator keys prevent group-relative paths from being resolved

- where: packages/prefs-schema/src/condition.ts:78 (formOf)
- scenario: A typed condition `{ all: [{ from: 'group', path: 'enabled' }], any: undefined }` can arise when an authoring helper explicitly clears the unused branch. Evaluation treats it as an `all`, but the shape validator counts the unset key and rejects it. `resolvePrefGroupConditions` leaves it unresolved, so a nested group's switch can read the unrelated root `enabled` instead of the group's switch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: combinator detection counts keys whose value is undefined
- confidence: sure

## A builder can promise a storage option even when the caller omits it

- where: packages/prefs-schema/src/build.ts:69 (pref.boolean)
- scenario: Call `pref.boolean<{ auto: {} }>('Grid', true)`. The call typechecks because `rest` is optional. The resulting type requires `auto` and `PrefValueOf` includes the unset state, but the runtime leaf has no `auto` and cannot unpin. Reading a property from the promised `auto` object can throw. The other generic builders with optional storage options have the same mismatch.
- evidence: read
- severity: low
- fix:
- size: design
- cause: optional argument controls required return fields
- confidence: sure

## Files read

packages/prefs-schema/src/action.ts
packages/prefs-schema/src/alias.ts
packages/prefs-schema/src/bounds.ts
packages/prefs-schema/src/build.ts
packages/prefs-schema/src/condition.ts
packages/prefs-schema/src/condition.typetest.ts
packages/prefs-schema/src/groupConditions.ts
packages/prefs-schema/src/groupConditions.typetest.ts
packages/prefs-schema/src/groups.ts
packages/prefs-schema/src/helpers.ts

<!-- done: 5 findings, files read: 10 -->
