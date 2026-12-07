# prefs-editor.PrefSchemaEditor.part2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked asset edits and selection, defaults and attribute rendering, drag and drop, view state, and draft, history, and submission hooks.

## Findings

- **An early submission acknowledgment can leave accepted edits in the draft** (medium, existing ledger finding, still present). `packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:94` reconciles on a change to `taken`, but `send` does not save its submitted snapshot until its asynchronous callback returns. If the host acknowledges first, reconciliation sees no snapshot and returns. Saving the snapshot afterward does not run reconciliation again, so accepted edits can remain in draft storage and undo history.

No new distinct finding confirmed in this pass.
