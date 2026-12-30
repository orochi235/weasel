## A weighted read drops branches with an unset inner selector
- where: packages/prefs-kernel/src/scope.ts:150 (weighScope)
- scenario: A number pref defaults to 10 and is scoped by theme, then by an admitted document selector. Dark has its own value of 30, while light goes through the generated document scope with no shared member. A store read with equal dark and light weights and no document selected returns 30 because the light branch contributes no sample. Light on its own reads 10, so an equal blend should read 20.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts
- size: function
- cause: missing shared member drops the branch's weight
- confidence: sure

## A scoped default on a clearable leaf is ignored by the condition reader
- where: packages/prefs-kernel/src/schema.ts:117 (PrefBase.defaultScope)
- scenario: Declare a clearable enum with default undefined and a defaultScope that selects an option for dark mode. With dark mode selected and no persisted value, the prefs store reads the dark option through prefScopedDefault, while prefReader over the same schema and empty values returns undefined because unsetValue exits for clearable leaves first. A condition checking for the dark option disagrees across the two readers.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/judge.ts
- size: line
- cause: the clearable fallback takes precedence over the explicit scoped default in one reader
- confidence: sure

## Condition decoding can use a different map entry than the value reader
- where: packages/prefs-kernel/src/shown.ts:68 (shownReaderOver)
- scenario: A map of tagged presets has entries named office and office.east. In one variant the item has an encoded boolean at enabled, and in another it has an east object with a differently encoded boolean at enabled. Read presets.office.east.enabled with office.east using the latter variant and office using that variant too. The value reader selects office.east by key presence and finds no top-level enabled. The shown reader rejects the first candidate by variant and decodes the missing value with the office entry's encoding, which can return true. A condition on the path can fire for a field absent from the selected entry.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/holding.ts
- size: function
- cause: variant matching can fall through to a different existing key after map lookup has committed to the first key
- confidence: sure

## The open custom-leaf type bypasses the clearable enum default constraint
- where: packages/prefs-kernel/src/schema.ts:244 (PrefCustom)
- scenario: A caller defines a schema child in a variable with kind 'enum' as const, clearable true, default 'normal', an options array, and the required name and description. It is assignable to PrefGroup.children through PrefCustom even though PrefEnum rejects it. An unset store reads 'normal' from the leaf's default, while prefReader treats the same unset leaf as cleared. The declared types should reject this built-in enum definition.
- evidence: read
- severity: low
- fix: packages/prefs-kernel/src/groups.ts, packages/prefs-kernel/src/build.ts
- size: design
- cause: the open custom discriminant also admits built-in kind names
- confidence: sure

## Files read

packages/prefs-kernel/src/schema.ts
packages/prefs-kernel/src/scope.ts
packages/prefs-kernel/src/scopeSpec.ts
packages/prefs-kernel/src/shown.ts

<!-- done: 4 findings, files read: 4 -->
