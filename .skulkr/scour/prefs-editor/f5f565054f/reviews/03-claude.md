## A clipboard status reappears when the condition returns to the one it was said against
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:69 (ConditionClipboard)
- scenario: press Copy ("Copied." shows, `said.of` = key K). Edit a value (key K2, status hides), then edit it back, or Undo, so the key is K again → "Copied." shows again though no press happened. The same goes for "The clipboard could not be read." and the other failure texts, and for a Copy whose `copyText` settles after the condition changed. The docstring says a status is said "until the condition changes". Instead the status is only hidden while the key differs, and `said` is never cleared.
- evidence: read
- severity: low
- size: function
- cause: status hidden by key comparison, never cleared on change
- confidence: sure

## A removal the parent does not apply leaves every later row with the wrong key
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx:57 (ConditionGroupRows remove / useRowKeys)
- scenario: `remove(i)` calls `drop(i)` before `write`, so the keys lose entry `i` whether or not the change lands. A controlled `onChange` that keeps `value` (it refuses the edit, or its store answers later) renders the same `parts.length`. Then `useRowKeys` sees `keys.length < count` and mints one key at the end, so row `i` takes row `i+1`'s key, and so on down the group. Every row from `i` on remounts under a key that belonged to its neighbor. Controls that keep state of their own (a number field's draft, focus) then land on the wrong condition, which the hook was written to prevent.
- evidence: read
- severity: low
- size: function
- cause: keys dropped optimistically, before the parent applies the change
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

<!-- done: 2 findings, files read: 11 -->
