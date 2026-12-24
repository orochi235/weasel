## Action search omits the catalog key when the pref fires an action
- where: packages/prefs-editor/src/PrefSchemaEditor/ActionList.tsx:21 (toRows)
- scenario: A catalog pref under the key `magnify` has the label “Zoom in” and fires `view.zoom.in`. Searching for its displayed catalog key `magnify` hides it, although the filter promises to find rows by key.
- evidence: read
- severity: low
- size: line
- cause: fired action ID replaces the key in searchable text
- confidence: sure

## The link button bypasses the structure tree's shape rule
- where: packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx:153 (StructurePane)
- scenario: A tree has a custom shape rule rejecting the link node under the selected row's parent. A link drag rejects that parent, but pressing the link button still invokes the insertion callback for that same parent.
- evidence: read
- severity: medium
- size: function
- cause: toolbar link target uses only the generic placement checks
- confidence: sure

## Add group opens a dialog for a location that rejects the group
- where: packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx:173 (StructurePane)
- scenario: In a Bundles asset with a depth allowance of at least three, select a member inside a bundle and use Add group. The dialog accepts a valid name and key and closes, but no group appears. The bundle shape permits groups only at the package and bundle levels, so the asset edit rejects the proposed third-level group.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useNodeAdder.ts
- size: function
- cause: branch add availability checks depth without checking the asset's shape
- confidence: sure

## Switching assets leaves action attributes active
- where: packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx:231 (AssetEditor)
- scenario: In the AssetEditor story, select Undo in the Actions shelf, then pick Canvas in Assets. The preview and structure switch to Canvas but Attributes continues to edit Undo. A structure or preview pick clears the action selection, while the asset pick resets only the structure selection.
- evidence: read
- severity: medium
- size: line
- cause: asset picker bypasses the action-selection reset
- confidence: sure

## Menu preview drops the alias source for section-backed schemas
- where: packages/prefs-editor/src/PrefSchemaEditor/PreviewPane.tsx:85 (MenuPreview)
- scenario: A menu layout points at a value in a schema asset rooted at a PrefSection. The Settings shelf can offer the value, but the preview resolves the menu without the section, so the alias cannot draw its target. BarMenu explicitly accepts either root shape.
- evidence: read
- severity: medium
- size: line
- cause: alias source is forwarded only when it has children
- confidence: sure

## An unmarked group in a pageless layout gets a page ghost
- where: packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx:186 (StructurePane)
- scenario: Drag a top-level group with no `as` out of a pageless layout's structure tree. The ghost uses the page-rail label and width even though this layout draws the group in its body. The ghost receives a top-level flag derived solely from the path and never sees the pageless mode.
- evidence: read
- severity: low
- size: line
- cause: page inference ignores pageless placement
- confidence: sure

## Editing a scale silently discards an unresolved suffix rename
- where: packages/prefs-editor/src/PrefSchemaEditor/UnitAttr.tsx:58 (UnitEditor)
- scenario: With accepted suffixes `mm` and `cm`, rename `mm` to `cm` and see the duplicate error. Adjust the scale while that error is displayed. The editor changes the scale for `mm` and silently replaces the visible `cm` draft with `mm`, even though the scale edit does not resolve the naming conflict.
- evidence: read
- severity: low
- size: function
- cause: scale edits use a setter that clears the rename draft
- confidence: sure

## Copy silently fails when the clipboard rejects the write
- where: packages/prefs-editor/src/PrefSchemaEditor/ExportPanel.tsx:10 (Copy)
- scenario: In an embedding that denies clipboard writes, click Copy on the literal or changes tab. The clipboard keeps its previous contents and the panel gives no indication the copy failed, even though copyText returns the outcome.
- evidence: read
- severity: low
- size: function
- cause: clipboard result is discarded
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

<!-- done: 8 findings, files read: 36 -->
