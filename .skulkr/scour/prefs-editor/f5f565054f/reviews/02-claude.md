## A Copy's or a failed Paste's late status overwrites a later press's status
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:38 (copy), :45 (paste `say`)
- scenario: press Paste, whose `clipboard.readText()` waits on the browser's permission prompt, then press Copy, which resolves first and says "Copied."; when the paste's read then fails, `say` checks only `press === pastes.current` (true, since no paste followed) and replaces "Copied." with "The clipboard could not be read." The reverse happens too: a slow `copyText` that resolves after a later Paste's failure message overwrites it with "Copied.", because `copy` checks nothing at all. The status shown then describes the older press, not the last one.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx
- size: function
- cause: copy and paste keep separate (or no) press counters
- confidence: likely

## A remove the parent does not apply shifts every later row's key
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx:19 (useRowKeys), :55 (remove)
- scenario: `remove(i)` calls `drop(i)`, which drops key `i` from state, then `onChange`. A controlled parent that turns the edit down (keeps `value` as it was) re-renders with the old count; `useRowKeys` sees `keys.length < count` and appends a fresh key at the end. Rows `i..n-2` now carry the keys of the rows after them, so each remounts under its neighbor's key, and the drafts and focus the keys exist to hold move to the wrong condition.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx
- size: function
- cause: key drop committed before the parent accepts the change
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
