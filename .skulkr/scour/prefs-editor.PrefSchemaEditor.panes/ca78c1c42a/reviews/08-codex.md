## Literal tab can show one asset while Copy copies another
- where: packages/prefs-editor/src/PrefSchemaEditor/ExportPanel.tsx:62 (ExportPanel)
- scenario: Switch from a TypeScript asset to a JSON asset with the literal tab visible. The deferred string can still be the TypeScript asset's text while the tab label and highlighter have switched to JSON and Copy uses the new text. The visible export and clipboard payload should correspond to the same selected asset.
- evidence: read
- severity: low
- size: function
- cause: deferral applies only to the displayed string
- confidence: sure

## Copy silently fails when the clipboard is unavailable
- where: packages/prefs-editor/src/PrefSchemaEditor/ExportPanel.tsx:10 (Copy)
- scenario: Click Copy while clipboard access is denied. The helper resolves false and the button gives no indication that the clipboard still holds its previous contents.
- evidence: read
- severity: low
- size: function
- cause: clipboard write result discarded
- confidence: sure

## An action group can disappear when filtering by its displayed key
- where: packages/prefs-editor/src/PrefSchemaEditor/ActionList.tsx:21 (toRows)
- scenario: Create an action group and move actions from unrelated namespaces into it, or leave the group empty. The group has no shared key tail, and filtering for its actual catalog key misses it unless the same query happens to match its display name or a descendant. The filter promises matches by key.
- evidence: read
- severity: low
- size: line
- cause: search indexes the abbreviated display tail instead of the catalog key
- confidence: sure

## The current asset can remain hidden after it changes headings
- where: packages/prefs-editor/src/PrefSchemaEditor/AssetList.tsx:65 (AssetList)
- scenario: Fold Toolbars and edit the current dialog so its root is drawn as a bar. The same selected id moves under Toolbars, but the folded heading stays closed and the current option disappears. The pane promises to unfold when the current asset moves under a heading.
- evidence: read
- severity: medium
- size: function
- cause: unfolding tracks selected id but ignores changes to its heading
- confidence: sure

## Add group opens a dialog for a bundle branch that cannot be added
- where: packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx:173 (StructurePane)
- scenario: Show a Bundles asset with no selected row and use Add group. The depth check allows the command, but the dialog creates a plain group at the root where bundle shape requires a package section. The commit refuses it after the dialog closes, and the add handler still attempts to select the missing row.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx, packages/prefs-editor/src/PrefSchemaEditor/useNodeAdder.ts
- size: function
- cause: dialog add checks depth without the asset's shape rule
- confidence: sure

## Toolbar groups get page-shaped drag ghosts
- where: packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx:187 (StructurePane renderGhost)
- scenario: Drag a direct child group with no explicit as out of a toolbar's Structure tree. The toolbar does not have pages, but the ghost is a narrow accent rail entry because the page test sees only that the group is at the root. It should portray a toolbar group.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx, packages/prefs-editor/src/PrefSchemaEditor/NodeGhost.tsx
- size: function
- cause: top-level ghost classification lacks the root layout
- confidence: sure

## Menu and toolbar schemas offer a Page tool without a page rail
- where: packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx:170 (StructurePane)
- scenario: Use the palette from a schema whose root is drawn as a menu or toolbar. The palette offers Page because pages is keyed only to pageless. The runtime menu and toolbar have no rail pages, so a Page tool cannot create the form element its label and ghost advertise.
- evidence: read
- severity: low
- size: line
- cause: page-tool availability ignores the root's presentation
- confidence: likely

## Unnamed accepted suffixes can carry over to another preference
- where: packages/prefs-editor/src/PrefSchemaEditor/UnitAttr.tsx:41 (UnitEditor)
- scenario: For a number preference, add an accepted suffix row and enter its scale but leave its suffix blank. Select a different number preference with the same saved accepted suffixes. The comparison drops the unnamed row, so a reused mounted unit control keeps that draft row and scale. Naming that row now saves the first preference's draft on the second.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx, packages/prefs-editor/src/PrefSchemaEditor/UnitAttr.tsx
- size: function
- cause: transient row state tracks saved contents without tracking the edited preference
- confidence: likely

## A menu preview gives the wrong explanation when it has only value controls
- where: packages/prefs-editor/src/PrefSchemaEditor/PreviewPane.tsx:95 (MenuPreview)
- scenario: Add a boolean pref to a menu. The preview supplies no value writer to the menu resolver. If the boolean is the only row, the preview says no named action is registered even though the boolean never names an action and needs a value writer to be shown.
- evidence: read
- severity: medium
- size: function
- cause: preview omits the value writer and assumes every unresolved row is an action
- confidence: likely

## Properties preview ignores the editor's drag wiring
- where: packages/prefs-editor/src/PrefSchemaEditor/PreviewPane.tsx:77 (PreviewPane)
- scenario: In the NodeProperties story, drag a property from Structure over the live properties panel. This preview branch never attaches the stage ref, forwards the drop marker, or handles drag starts. The same live preview editing workflow available in the dialog and toolbar views cannot address a properties row.
- evidence: read
- severity: medium
- size: design
- cause: section preview only receives selection and default editing callbacks
- confidence: sure

## Removing the final editable asset crashes the editor
- where: packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx:128 (AssetEditor)
- scenario: A host deletes the last dialog and passes the resulting empty asset set, or keeps the actions catalog as the only asset. AssetSet permits both states. The view's fallback reads the id of a nonexistent tree asset, so the editor crashes instead of showing an empty state or expressing the requirement in its props.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx, packages/prefs-editor/src/PrefSchemaEditor/useAssetView.ts
- size: design
- cause: editor assumes an editable asset exists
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

<!-- done: 11 findings, files read: 36 -->
