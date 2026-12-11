# prefs-editor findings

## Repointing an "is not set" row to another pref flips it to "is set"
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx:107 (ConditionRow, pref picker `onSelectionChange` → `rowAt(next, row)`)
- scenario: row `{ not: { path: 'canvas.author' } }` draws as "Author / is not set". Pick another string (or any non-boolean/enum/number) pref, say `title`, in the row's pref picker. `rowAt` only keeps the old comparison when the moved test holds an operator (`operatorsOf(moved.test).length > 0`); an unset row holds none, so it falls through to `withComparison(..., comparisonsFor(leaf)[0])` = `'set'` with `negated: false`. The row becomes `{ path: 'title' }`, "is set": the condition now means the opposite, with nothing said. Should keep `unset` (negated) when the new leaf offers it, as it keeps `off`/`notIn` etc.
- evidence: read (conditionRows.ts:148-160, OTHER = ['set','unset'] at :33, withComparison :106)
- severity: medium
- fix: packages/prefs/src/edit/conditionRows.ts
- size: line
- cause: rowAt requires an operator to keep the old comparison, but set/unset hold none
- confidence: sure

## A slow Paste failing after a later Copy overwrites the Copy's status
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:44 (ConditionClipboard, paste `say`)
- scenario: press Paste (the read waits on the browser's clipboard permission prompt), then press Copy; Copy resolves and says "Copied.". The user then denies the read: `say(UNREAD)` checks only `press === pastes.current`, which Copy never bumps, so "The clipboard could not be read." replaces "Copied." — the status reports the earlier press as the last one. Copy should invalidate an in-flight paste's status (bump `pastes`, or share one press counter).
- evidence: read
- severity: low
- size: line
- cause: press counter covers pastes only, not copies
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
