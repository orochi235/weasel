## The exported code can disagree with the text copied from its tab
- where: packages/prefs-editor/src/PrefSchemaEditor/ExportPanel.tsx:44 (ExportPanel)
- scenario: After an edit or an asset switch, the deferred value can keep the previous literal on screen while Copy already uses the new one. A switch between a JSON asset and a schema can also display the old code under the new tab label and syntax mode.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/ExportPanel.tsx
- size: line
- cause: contents are deferred separately from the tab and copy action
- confidence: sure

## A selected asset can disappear into a folded heading when its presentation changes
- where: packages/prefs-editor/src/PrefSchemaEditor/AssetList.tsx:66 (AssetList)
- scenario: Fold Menus, select a panel, then change its root presentation to menu. The asset moves to Menus with its existing ID. The heading stays folded, so the sidebar hides the asset that is still open despite promising to unfold its new heading.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/AssetList.tsx
- size: line
- cause: heading expansion watches only the selected ID
- confidence: sure

## Dragging an alias within its own schema loses the target in the ghost
- where: packages/prefs-editor/src/PrefSchemaEditor/NodeGhost.tsx:36 (NodeGhost)
- scenario: Use the link tool to create an alias of a setting in a dialog, then drag that alias out of Structure. The ghost mounts a form whose only entry is the alias and receives no external target schema. It cannot resolve the original setting, so it draws an unresolved alias instead of the setting's row.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx, packages/prefs-editor/src/PrefSchemaEditor/PreviewPane.tsx
- size: function
- cause: synthetic ghost schema lacks the alias lookup context
- confidence: sure

## A toolbar's top-level group gets a page ghost
- where: packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx:187 (StructurePane)
- scenario: Open the toolbar story, clear selection, and add a group. Add group creates a bare group at the toolbar root. Drag that group out of Structure and its ghost becomes a page rail entry, although the toolbar has no page rail and the group draws in the bar.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/NodeGhost.tsx, packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts
- size: function
- cause: implicit page classification uses root position without checking root presentation
- confidence: sure

## Opening the icon list by keyboard can focus an offscreen option
- where: packages/prefs-editor/src/PrefSchemaEditor/IconPicker.tsx:50 (IconPicker)
- scenario: Open the picker for an icon near the end of the registry and Tab from search into the list. The active descendant is the selected icon, but the list starts scrolled to the top and only scrolls after a navigation key. Enter can therefore accept a choice that the focused list is not showing.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/IconPicker.tsx
- size: function
- cause: scroll synchronization exists only in the navigation handler
- confidence: likely

## An accepted unit suffix can display a conversion the parser ignores
- where: packages/prefs-editor/src/PrefSchemaEditor/UnitAttr.tsx:50 (UnitEditor)
- scenario: Set the display suffix to cm, then add cm under Also typed as with scale 10. The editor accepts and stores the row, but prefUnitAccepts overlays cm with the display-unit conversion. The custom scale never takes effect.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/UnitAttr.tsx
- size: function
- cause: duplicate detection excludes the display suffix
- confidence: sure

## Editing a closed menu makes it open again
- where: packages/prefs-editor/src/PrefSchemaEditor/PreviewPane.tsx:93 (MenuPreview)
- scenario: Close a nonempty preview menu and rename a row in Attributes. The serialized schema changes the BarMenu key, so a new instance runs defaultOpen and opens over the editor even though the reader dismissed it.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/PreviewPane.tsx, packages/ui/src/components/Bar/BarMenu.tsx
- size: function
- cause: schema edits remount the menu and reset dismissal state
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

<!-- done: 7 findings, files read: 36 -->
