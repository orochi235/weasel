## Copy can return a different literal from the one on screen
- where: packages/prefs-editor/src/PrefSchemaEditor/ExportPanel.tsx:42 (ExportPanel)
- scenario: Switch assets while the export panel is visible. During the deferred render the panel can still show the previous asset's text under the new asset's tab, while Copy already uses the new asset's text. The visible literal and the copied literal should agree.
- evidence: read
- severity: low
- size: function
- cause: Deferred text paired with live export metadata and copy payload
- confidence: sure

## Menu previews discard aliases into node property schemas
- where: packages/prefs-editor/src/PrefSchemaEditor/PreviewPane.tsx:85 (MenuPreview)
- scenario: Make a menu layout over a node property schema and add a pointer to one of its boolean settings. The property schema has members instead of children, so the preview drops it from both resolver calls and omits the pointer's row. BarMenu and its resolver both accept section roots and can resolve that row.
- evidence: read
- severity: medium
- size: line
- cause: Alias source narrowed to groups
- confidence: sure

## A pane without pages can show a rail-entry drag ghost
- where: packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx:187 (StructurePane)
- scenario: Drag a top-level group with no explicit as out of the structure tree of a toolbar. The toolbar root files nothing onto pages, but the structure pane sets topLevel solely from the node's parent path. NodeGhost classifies the group as a page and draws only its name in the narrow rail ghost. The ghost should depict a non-page group.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/NodeGhost.tsx, packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts
- size: function
- cause: Ghost classification omits the root's page policy
- confidence: sure

## An accepted suffix can silently ignore the scale entered for it
- where: packages/prefs-editor/src/PrefSchemaEditor/UnitAttr.tsx:51 (UnitEditor)
- scenario: Give a number a display suffix of cm, add cm under Also typed as, and set that row's scale to 0.1. The editor accepts and exports the row, but prefUnitAccepts always overrides cm with the display scale of 1. The editor should signal the conflict or present that conversion as fixed. Existing prefUnit-generated data already includes this identity row.
- evidence: read
- severity: low
- size: function
- cause: Alternate suffix validation ignores the primary suffix
- confidence: sure

## Filtering Actions can hide a row whose displayed key matches
- where: packages/prefs-editor/src/PrefSchemaEditor/ActionList.tsx:21 (toRows)
- scenario: Give an editable action catalog a group keyed quickSave and named Utilities, then put file.save under it. With a single action the group can show file as its derived key tail. Filtering for quickSave finds neither the group nor its child because the group indexes its name and derived tail, and the child indexes its name and fired action id. The documented key filter should find the group by its catalog key.
- evidence: read
- severity: low
- size: line
- cause: Search indexes the fired action in place of the catalog key
- confidence: sure

## The asset editor throws when the host removes its final visible asset
- where: packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx:128 (AssetEditor)
- scenario: A host mounts with a settings asset and an action catalog, then closes the settings asset by passing an asset set with only the catalog. useAssetView falls back to shownAssets(assetSet)[0], which is undefined. Reading the fallback's root throws. The public asset-set type permits this and the editor should handle the empty view or require a visible asset at its boundary.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useAssetView.ts
- size: design
- cause: Required visible asset missing from the input contract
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

<!-- done: 6 findings, files read: 36 -->
