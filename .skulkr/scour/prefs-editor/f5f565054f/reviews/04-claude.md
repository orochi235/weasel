# Findings: prefs-editor

## A compared number can be set to ±Infinity, which the condition then cannot be written with
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx:63 (ValueControl)
- scenario: a number pref with an `infinity` end (e.g. `max` standing for ∞). `numberFieldProps` lets that end be typed or dragged to (`±Infinity is a value only where an end of the leaf stands for it`), and ValueControl's `setValue` only rejects `NaN`, so the test becomes `{ path, atMost: Infinity }`. JSON writes that as `null`: Copy then refuses with "holds a number JSON cannot write", and the schema it is saved into exports `atMost: null`, which is no longer a valid test. The value a person types should be refused unless it is finite, the way the clipboard already refuses it.
- evidence: read (ConditionRow.tsx:63, ui prefField.tsx numberFieldProps, ConditionClipboard.tsx conditionJson)
- severity: low
- fix: packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx
- size: line
- cause: guard checks NaN, not finiteness
- confidence: likely

## Files read
packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx
packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx
packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx
packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.module.css
packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.stories.module.css
packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.stories.tsx
packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx
packages/prefs-editor/src/PrefConditionEditor/prefOption.tsx
packages/prefs-editor/src/icons.gen.ts
packages/prefs-editor/src/index.ts
packages/prefs-editor/src/testing/prefSchemaEditor.ts

<!-- done: 1 findings, files read: 11 -->
