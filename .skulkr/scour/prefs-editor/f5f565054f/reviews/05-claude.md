# Findings: prefs-editor (PrefConditionEditor)

## A number comparison's value is clamped to the leaf's own bounds, so a strict comparison typed at or past a bound changes meaning
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx:60 (ValueControl)
- scenario: the stories' `canvas.gridSize` has `min: 1`. A user writes "Grid size is above 0", meaning any size. `prefFieldProps` builds the leaf's own number field, whose `onChange` runs `clampToBounds` from `prefDisplayBounds(leaf)` (packages/ui/src/components/Prefs/prefField.tsx:102-104), so 0 is stored as `above: 1`. The condition then fails at grid size 1, which the user meant to include. `below max+1` and `atMost`/`isNot` past a bound are rewritten the same way. A threshold is a comparison operand, not a value of the pref, so the leaf's bounds should not clamp it. Its unit conversion should still apply.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx (build the field from a copy of the leaf without `min`/`max`, or override `min`/`max` on the props and skip the clamp)
- size: function
- cause: the pref's value bounds are reused as bounds on the comparison operand
- confidence: likely

## The clipboard's status is a `role="status"` region mounted along with its text, so screen readers often never announce "Copied." or a paste failure
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:63 (ConditionClipboard)
- scenario: a screen-reader user presses Copy or Paste. `<span role="status">` is inserted into the DOM already holding its text, and is removed whenever `said` is null or stale. Live regions announce changes to a region that already exists, and NVDA and JAWS commonly skip a region that arrives with its content, so the only feedback for a failed paste ("The clipboard holds no condition.") can go unheard. A second identical message (Copy pressed twice) leaves the text unchanged, so nothing is announced either. The region should always be mounted, and only its text should change.
- evidence: read
- severity: low
- size: line
- cause: live region mounted conditionally instead of kept and updated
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
