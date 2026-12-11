## A Copy or Paste status comes back when the condition returns to a value it held at the press
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:68 (ConditionClipboard)
- scenario: press Copy on condition A ("Copied." shows), change a comparison (status hidden, since `said.of !== key`), then change it back to A. `said` was never cleared, `keyOf(A)` matches `said.of` again, and "Copied." reappears for a press made before two edits. The same happens with "The clipboard holds no condition." after a failed paste. The docstring says a press's result "is said until the condition changes"; it should stay gone once the condition has changed.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx
- size: line
- cause: status hidden by key comparison, never cleared on change
- confidence: sure

## The status live region mounts together with its text, so screen readers often don't announce it
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:68 (ConditionClipboard)
- scenario: press Copy. The `<span role="status">` is inserted already holding "Copied.". VoiceOver and NVDA reliably announce changes only inside a live region that was already in the DOM, so the result of Copy or a failed Paste is often never spoken, and a screen-reader user gets no feedback from either button. The region should always be rendered (empty when there is nothing to say) and only its text should change.
- evidence: read
- severity: low
- size: line
- cause: live region rendered conditionally
- confidence: likely

## Removing a row drops its key even when the parent does not take the removal, so later rows' keys shift
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx:55 (ConditionGroupRows remove / useRowKeys)
- scenario: a consumer whose `onChange` rejects or defers an edit (it validates, or commits on a later tick) gets a press of "Remove condition 2" on rows [a, b, c]. `drop(1)` sets the keys to [k0, k2] while `parts` stays at three rows. The next render sees a count mismatch and mints a key at the end, giving [k0, k2, k3]. Row b now carries c's key and c carries a fresh one, so control state and focus move to the wrong rows. The key should be dropped only when the parts actually lose that row.
- evidence: read
- severity: low
- size: function
- cause: key state updated before the controlled value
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

<!-- done: 3 findings, files read: 11 -->
