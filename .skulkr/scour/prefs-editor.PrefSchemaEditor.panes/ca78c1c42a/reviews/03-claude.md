## NumberText commits on every blur, so tabbing through a unit field records an empty undo step
- where: packages/prefs-editor/src/PrefSchemaEditor/NumberText.tsx:24 (commit)
- scenario: a number pref with a `unit` is selected; the reader focuses "Unit offset" (or scale/places, or an accepted suffix's scale) and tabs away without typing. `commit` runs on blur with the unchanged draft and calls `onCommit(value)`. `UnitEditor.write` then builds a fresh object through `tidy`, `setAttribute` always returns a new root, and `useDocument.commit` compares roots by identity (`sameRoots`), so a no-op lands as a history step: Undo does nothing visible, the draft is re-saved, and the draft-saved time moves. Pressing Enter and then leaving the field commits twice. Only text that differs from `shown` should commit.
- evidence: read (NumberText.commit; UnitAttr.write/tidy; schemaEdit.setAttribute always copies; assetSet.sameRoots is identity-only)
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/NumberText.tsx
- size: line
- cause: commit not gated on draft !== shown
- confidence: likely

## Kind picker stores the string "null" when the Select reports a cleared selection
- where: packages/prefs-editor/src/PrefSchemaEditor/AddNodeDialog.tsx:60 (AddNodeForm)
- scenario: React Aria's Select calls `onSelectionChange(null)` when its selection is cleared. `setKind(String(k))` then stores `'null'`, so `missing` reads false, Add is enabled, and `onAdd` gets `kind: 'null'`. It should map null to null.
- evidence: read
- severity: low
- size: line
- cause: unguarded String() on a nullable key
- confidence: likely

## IconPicker option ids collide for refs differing only in non-word characters
- where: packages/prefs-editor/src/PrefSchemaEditor/IconPicker.tsx:16 (optionId)
- scenario: refs such as `ui:arrow-up` and `ui:arrow_up` (or `a:b.c` and `a:b_c`) both map to the same `${base}-ui_arrow_up` id. That gives duplicate DOM ids, and `aria-activedescendant` names the wrong cell for assistive tech. An injective encoding (an index, or escaping `_`) avoids it.
- evidence: read
- severity: low
- size: line
- cause: lossy id encoding
- confidence: sure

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
