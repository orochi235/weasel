## Adding a group to an empty editor writes `{ any: [] }`, a condition that never holds, and the group vanishes into the root
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx:77 (ConditionGroupRows, "Any of…" button), with PrefConditionEditor.tsx:117 (rootCondition)
- scenario: value `undefined` → press "Any of…" (the root's `nestedQuantifier('all')`). `write` sends `{ quantifier: 'all', parts: [{ any: [] }] }`; `rootCondition` collapses one row under `all` to that row, so `onChange({ any: [] })`. That condition never holds, so the pref it governs is hidden. On rerender `rootGroup({ any: [] })` reads it as the root itself (quantifier Any of, no parts): the nested group the user asked for is not drawn, and since the root has no `name` the "No rows, which never holds" note is not drawn either. The editor's doc promises "With no rows left the condition is `undefined`". The same happens with root rows `[a, { any: [] }]` when `a` is removed. Expected: the empty group is kept as a nested group (or the root stays undefined until it holds a row), and a root with no rows never writes a condition that never holds without saying so.
- evidence: read (traced through `rootGroup`, `rootCondition`, `groupOf` in packages/prefs/src/edit/conditionGroups.ts)
- severity: medium
- fix: packages/prefs/src/edit/conditionGroups.ts (rootCondition), packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx
- size: function
- cause: rootCondition collapses a lone empty group into the root
- confidence: sure

## Paste's failure message is tagged with the value from before the await, so it is never shown if the value changed meanwhile
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:18 (say, inside paste)
- scenario: press Paste; while `clipboard.readText()` waits on the browser's permission prompt, the condition is edited (or the parent replaces `value`). The read then fails or holds no condition; `say` records `of: value` from the render that made the closure, which no longer equals the current `value`, so `said.of === value` is false and the "The clipboard holds no condition." / "could not be read" status is dropped silently. Expected: the message shows against the value current when it is said (e.g. a ref to the latest value).
- evidence: read
- severity: low
- size: line
- cause: stale closure over value across await
- confidence: likely

## A pref with no name gets a picker label of its path but a text value starting with a blank
- where: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx:107 (prefOptions)
- scenario: a leaf with `name: ''` (or unset) is labeled `leaf.name || path`, but its `textValue` is `` `${leaf.name} ${where}` `` → `" canvas.x"`; type-ahead and the option's accessible text read differently from what is drawn. ConditionRow.tsx:97 answers the same question with `found?.leaf.name || test.path`. Expected: one fallback used for both label and textValue.
- evidence: read
- severity: low
- size: line
- cause: name fallback applied to label only
- confidence: sure

## The row's own fallback option names an entry field "this entry:" where the picker names it for the item
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx:98 (ConditionRow, `where`)
- scenario: with `entryOf` whose item is named "Phase", and `exclude` leaving out the field a row already reads (`from: 'item'`), the row's pref select draws its own option labeled `this entry: mode`, while the same field elsewhere in the pickers reads `this Phase: mode`. Two places format the same leaf's location differently; ConditionRow has no access to `entryOf` through `ConditionScope`. Expected: one formatter for a leaf's location, used by both.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx
- size: function
- cause: location label formatted in two places
- confidence: sure

## Files read
packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx
packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx
packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx
packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.module.css
packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.stories.module.css
packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.stories.tsx
packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx
packages/prefs-editor/src/icons.gen.ts
packages/prefs-editor/src/index.ts
packages/prefs-editor/src/testing/prefSchemaEditor.ts

<!-- done: 4 findings, files read: 10 -->
