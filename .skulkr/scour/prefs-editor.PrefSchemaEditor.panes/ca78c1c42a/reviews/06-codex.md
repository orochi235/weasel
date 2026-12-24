# prefs-editor.PrefSchemaEditor.part1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked asset and schema editor wiring, selection and structure panes, attribute controls, keyboard handling, preview, and export and submission behavior.

## Findings

- **Undo while typing in the asset editor can undo an unrelated schema edit** (medium). `packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx:45` intercepts history shortcuts at the editor boundary and prevents their default behavior before checking whether focus is in a text field. A field can still hold an uncommitted draft, so an Undo keystroke intended to revert typing instead steps the asset's history and changes the document.
