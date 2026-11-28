# prefs-editor findings

## A row whose pref is not among the picker's options labels it differently from the picker: entry fields say "this entry" and prefs of `over` lose their schema name
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx:93 (ConditionRow, `where`)
- scenario: Editor with `entryOf` a list whose item is named "Phase" and `exclude: ['phases.*.mode']`, holding a row `{ from: 'item', path: 'mode', is: 'a' }` (the doc says a row already reading an excluded pref keeps it). The pref isn't in `prefOptions`, so the row adds its own option, labeled `Mode this entry: mode`. The picker everywhere else says `this Phase: mode` (PrefConditionEditor.tsx:110). For an excluded or otherwise missing pref read from `over`, the row's label is the bare path, with no `<over name>:` prefix, so it reads as a root pref of `schema`. The same label is worked out in two places, and the two disagree.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx, packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx
- size: function
- cause: option label formatted in two places
- confidence: sure

## `exclude` with an entry path that ends at the entry (`phases.*`) or names the list (`phases`) leaves every entry field in the picker
- where: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx:24 (excluded)
- scenario: The condition's node is the list item itself, so the caller passes `exclude: ['phases.*']` (or `['phases']`) and `entryOf: phasesList`. The docs say "the pref at one, and every pref beneath one, is left out", and the entry's fields are beneath both paths. But `out.lastIndexOf('.*.')` is -1 for both, so the `from: 'item'` leaves are never excluded, and every field of the entry is still offered.
- evidence: read
- severity: low
- size: line
- cause: entry step matched only with a trailing dot
- confidence: likely

## Copy's "Copied." can attach to a condition that was never copied
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:19 (copy)
- scenario: `say` closes over the `value` of the render in which Copy was pressed, and records it as `of` only when `copyText` resolves. If the condition changes before then (an edit made while the clipboard write is still pending), the status is stored against the old value and hidden, which is right. If the edit is undone back to the same object while the write is still pending, the old status shows again. The bigger issue is a parent that rebuilds an equal but new condition object on each render: `said.of === value` fails at once, and no feedback ever appears.
- evidence: read
- severity: low
- size: line
- cause: status keyed by object identity
- confidence: likely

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

<!-- done: 3 findings, files read: 10 -->
