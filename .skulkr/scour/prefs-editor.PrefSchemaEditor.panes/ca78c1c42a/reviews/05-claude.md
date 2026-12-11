## NumberText commits on every blur, and twice on Enter, even when the text is unchanged
- where: packages/prefs-editor/src/PrefSchemaEditor/NumberText.tsx:24 (commit)
- scenario: tab through the unit fields of a number pref (Unit scale, offset, places, an accepted suffix's scale) without typing anything, or press Enter and then leave the field → each blur calls `onCommit(value)` with the value it already holds (Enter + blur calls it twice). In UnitEditor that runs `write` → `ctx.setValue(tidy(...))`, a new but equal unit object → AttributesPane `writeAll` → `setAttribute` always builds a new root (schemaEdit.ts:101 has no equality short-circuit) and `editAsset` only refuses `asset.root === next` → the document records an edit that changes nothing, which takes an Undo press to step past and can split the history. It should skip the commit when the trimmed draft equals `shown`.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/NumberText.tsx
- size: line
- cause: no unchanged-draft check before onCommit
- confidence: likely

## The Parts and Settings lists hide filter matches inside groups the reader folded
- where: packages/prefs-editor/src/PrefSchemaEditor/PartsList.tsx:69 (PartsList), packages/prefs-editor/src/PrefSchemaEditor/SettingsTree.tsx:71 (SettingsTree)
- scenario: fold a group in the shelf's Settings (or Parts) list, then type in the structure's filter something that matches a setting inside it → `seekRows` keeps the group and its match, but expansion is uncontrolled (`defaultExpandedIds={open}`), so the group stays folded and the match is out of sight. ActionList (`expandedIds={sought !== '' ? treeBranchIds(rows) : …}`) and the structure tree both open every branch while a filter is set, so the same filter answers "are matches shown" two ways. The same uncontrolled default also leaves a group that appears after mount (a setting added to the dialog under a new group) folded in these lists, where ActionList starts new groups open.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/PartsList.tsx, packages/prefs-editor/src/PrefSchemaEditor/SettingsTree.tsx
- size: function
- cause: uncontrolled expansion ignores the filter
- confidence: likely

## Clearing the Kind select in Add pref stores the kind "null"
- where: packages/prefs-editor/src/PrefSchemaEditor/AddNodeDialog.tsx:63 (AddNodeForm)
- scenario: React Aria's Select calls `onSelectionChange(null)` when its selection is cleared → `setKind(String(k))` stores `'null'`, so `missing` turns false, Add becomes enabled, and `onAdd({ kind: 'null' })` asks for a pref of a kind no picker offers. It should store `null` when `k` is null.
- evidence: read
- severity: low
- size: line
- cause: String() applied to a null key
- confidence: likely

## IconPicker option ids collide for refs that differ only in non-word characters
- where: packages/prefs-editor/src/PrefSchemaEditor/IconPicker.tsx:16 (optionId)
- scenario: two registered icons `set:a-b` and `set:a_b` (or `a.b` / `a_b`) both map to `…-set_a_b` → duplicate DOM ids, and `aria-activedescendant` points a screen reader at the first one while the second is the active cell. An id built from the option's index in `flat` (or an escaped ref) would be unique.
- evidence: read
- severity: low
- size: line
- cause: lossy id escaping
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

<!-- done: 4 findings, files read: 36 -->
