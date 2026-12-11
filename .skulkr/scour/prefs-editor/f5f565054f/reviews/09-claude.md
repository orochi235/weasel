# Findings: prefs-editor (PrefConditionEditor)

## A Copy or Paste status shows again when the condition returns to an earlier value
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:22 (keyOf), :66 (status render)
- scenario: press Copy ("Copied." is shown against the current condition's JSON), edit a row (status hidden because `said.of !== key`), then undo or edit the row back. The key matches `said.of` again and "Copied." reappears, though the condition changed twice since that press. The component's doc says a press's status is shown "until the condition changes". `said` is never cleared when the key moves away; it is only hidden while the content differs.
- evidence: read
- severity: low
- fix: ConditionClipboard.tsx
- size: function
- cause: status keyed by content, never cleared on change
- confidence: sure

## The editor cannot be told its condition is an item's own showIf, so the `item-show` problem is never said
- where: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx:93 (site)
- scenario: the schema editor puts a condition on a list's `item.showIf`. `checkPrefConditions` and `conditionMarks` (packages/prefs/src/edit/conditionMarks.ts:26) build the site with `itemShowIf: true` and report "a list's item is drawn with each entry and is never hidden". PrefConditionEditor builds its site from `entryOf` and `group` only and has no prop for `itemShowIf`, so its rows show no problem for a condition that the schema check rejects. The site is built two ways in two places.
- evidence: read
- severity: low
- fix: PrefConditionEditor.tsx, PrefSchemaEditor/attributeRenderers.tsx
- size: function
- cause: PrefConditionSite field dropped on the editor path
- confidence: likely

## `exclude` through any list's entry drops the same-named field from `entryOf`'s fields
- where: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx:28 (excluded)
- scenario: for an item leaf (`from: 'item'`), `excluded` keeps only what follows the last `.*.` of each excluded path and never checks that the prefix names `entryOf`. With `exclude: ['layers.*.mode']` and `entryOf` set to the `phases` list, the `phases` entry's own `mode` field is dropped from the pickers, although the excluded path is under another list.
- evidence: read
- severity: low
- fix: PrefConditionEditor.tsx (needs entryOf's path, or exclude given relative to the entry)
- size: design
- cause: entry prefix of exclude path ignored
- confidence: likely

## Row keys shift onto the wrong rows when a parent does not apply a removal
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx:19 (useRowKeys), :60 (remove)
- scenario: `remove(i)` calls `drop(i)`, which shortens `keys` at once, before the parent has applied the new `parts`. If the parent ignores or rejects the change (a read-only preview, or a store that refuses it), `parts.length` stays n while `keys` is n−1. The mismatch branch then appends a new key at the end, so every row after `i` takes the key of the row below it. React then reuses the wrong ConditionRow for each of those rows, and any number-input draft or focus follows the key to the wrong condition. The documented aim is that a key stays with its row.
- evidence: read
- severity: low
- fix: ConditionGroupRows.tsx
- size: function
- cause: key list mutated ahead of controlled value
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

<!-- done: 4 findings, files read: 11 -->
