## NumberText commits on every blur, changed or not, and twice on Enter then blur
- where: packages/prefs-editor/src/PrefSchemaEditor/NumberText.tsx:24 (commit)
- scenario: focus a unit field (e.g. "Unit scale" holding 1) and tab away without typing → `commit` parses the unchanged draft and calls `onCommit(1)`; UnitEditor's `write` builds a fresh object through `tidy`, so `ctx.setValue` gets a new value and the editor records an edit with nothing changed. Enter followed by leaving the field commits a second time. A field should only commit when its parsed number differs from `value`.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/NumberText.tsx
- size: line
- cause: no unchanged-value check before onCommit
- confidence: likely

## IconPicker option ids collide for refs differing only in non-word characters
- where: packages/prefs-editor/src/PrefSchemaEditor/IconPicker.tsx:16 (optionId)
- scenario: two registered icons `set:arrow-up` and `set:arrow_up` (or `a.b`/`a-b`) both map to `${base}-set_arrow_up` → duplicate DOM ids; `aria-activedescendant` points at the first, so a screen reader announces the wrong icon while the keyboard moves to the second. The id should be an injective encoding (e.g. the index in `flat`, or escaping each char).
- evidence: read
- severity: low
- size: line
- cause: lossy id sanitizing
- confidence: sure

## AddNodeDialog writes the string "null" as the kind when the Select reports no key
- where: packages/prefs-editor/src/PrefSchemaEditor/AddNodeDialog.tsx:63 (AddNodeForm)
- scenario: React Aria's single Select calls `onSelectionChange(null)` when its selection is cleared → `setKind(String(null))` stores `'null'`, `missing` turns false, and Add submits a pref of kind `'null'` instead of staying disabled. Should be `setKind(k === null ? null : String(k))`.
- evidence: read
- severity: low
- size: line
- cause: String() on a nullable key
- confidence: likely

## Files read
packages/prefs-editor/src/PrefSchemaEditor/ActionList.tsx
packages/prefs-editor/src/PrefSchemaEditor/AddNodeDialog.tsx
packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.demo.ts
packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.fixture.tsx
packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.stories.module.css
packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.stories.tsx
packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx
packages/prefs-editor/src/PrefSchemaEditor/AssetList.module.css
packages/prefs-editor/src/PrefSchemaEditor/AssetList.tsx
packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx
packages/prefs-editor/src/PrefSchemaEditor/BundlePreview.module.css
packages/prefs-editor/src/PrefSchemaEditor/BundlePreview.tsx
packages/prefs-editor/src/PrefSchemaEditor/EditorBar.tsx
packages/prefs-editor/src/PrefSchemaEditor/EditorNotice.tsx
packages/prefs-editor/src/PrefSchemaEditor/ExportPanel.tsx
packages/prefs-editor/src/PrefSchemaEditor/IconAttrField.module.css
packages/prefs-editor/src/PrefSchemaEditor/IconAttrField.tsx
packages/prefs-editor/src/PrefSchemaEditor/IconPicker.module.css
packages/prefs-editor/src/PrefSchemaEditor/IconPicker.tsx
packages/prefs-editor/src/PrefSchemaEditor/IdentityForm.tsx
packages/prefs-editor/src/PrefSchemaEditor/NodeGhost.tsx
packages/prefs-editor/src/PrefSchemaEditor/NumberText.tsx
packages/prefs-editor/src/PrefSchemaEditor/Palette.tsx
packages/prefs-editor/src/PrefSchemaEditor/PaneHeader.tsx
packages/prefs-editor/src/PrefSchemaEditor/PartsList.tsx
packages/prefs-editor/src/PrefSchemaEditor/PrefSchemaEditor.module.css
packages/prefs-editor/src/PrefSchemaEditor/PrefSchemaEditor.stories.module.css
packages/prefs-editor/src/PrefSchemaEditor/PrefSchemaEditor.stories.tsx
packages/prefs-editor/src/PrefSchemaEditor/PrefSchemaEditor.tsx
packages/prefs-editor/src/PrefSchemaEditor/PreviewPane.tsx
packages/prefs-editor/src/PrefSchemaEditor/SettingsTree.tsx
packages/prefs-editor/src/PrefSchemaEditor/Shelf.tsx
packages/prefs-editor/src/PrefSchemaEditor/StoredArea.tsx
packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx
packages/prefs-editor/src/PrefSchemaEditor/StructureTools.tsx
packages/prefs-editor/src/PrefSchemaEditor/UnitAttr.tsx

<!-- done: 3 findings, files read: 36 -->
