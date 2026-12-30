## A blend drops the default contribution when a nested selector has no selection
- where: packages/prefs-kernel/src/scope.ts:150 (weighScope)
- scenario: A number defaults to 10 and is split by theme and an admitted document selector. Dark has a nested document scope with a value for one document and no shared value. Light reads 30. Blend dark and light equally without supplying a document. A dark-only read falls back to 10 and a light-only read returns 30. The blend drops dark entirely and returns 30 instead of 20.
- evidence: read
- severity: medium
- size: function
- cause: the missing selector branch discards its weight when the scope has no shared member
- confidence: sure

## Assigning a clearable enum to PrefLeaf bypasses its default constraint
- where: packages/prefs-kernel/src/schema.ts:358 (PrefLeaf)
- scenario: Put an inline enum with `clearable: true`, `default: 'super'`, and super/sub options into a group. The open PrefCustom arm accepts the built-in kind and the nonempty default. Consumers then treat it as a clearable enum, despite its declaration allowing a missing field to reselect Super. Declaring the same leaf as PrefEnum rejects it.
- evidence: read
- severity: medium
- size: design
- cause: the open custom leaf arm overlaps the built-in discriminants
- confidence: sure

## Condition decoding can use the schema of a different map entry from the one read
- where: packages/prefs-kernel/src/shown.ts:67 (shownReaderOver)
- scenario: A map of unions has both `office.east` and `office` as keys. One union variant declares `flag` and an encoded boolean at `east.flag`, whose encoding reads an absent stored value as false. Give the shorter key that variant and the longer key another variant with no `flag`. A condition reads the unescaped path `presets.office.east.flag`. The value reader chooses the existing longest key and returns undefined for its absent field. The shown reader skips that key because its variant fails the filter and decodes undefined through the shorter key's boolean, so a test for false succeeds on a field the selected entry does not hold.
- evidence: read
- severity: low
- size: function
- cause: schema selection backtracks across entry keys after value lookup has committed to a key
- confidence: sure

## Files read

packages/prefs-kernel/src/schema.ts
packages/prefs-kernel/src/scope.ts
packages/prefs-kernel/src/scopeSpec.ts
packages/prefs-kernel/src/shown.ts

<!-- done: 3 findings, files read: 4 -->
