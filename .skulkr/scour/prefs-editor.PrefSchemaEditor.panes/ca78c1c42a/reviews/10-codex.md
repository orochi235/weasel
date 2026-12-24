## Empty asset sets crash the editor
- where: packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx:128 (AssetEditor)
- scenario: Mount the editor with an empty assets array while a host loads its assets, or pass an action catalog as the sole asset. Both satisfy AssetSet, but useAssetView reads .id from the first entry in shownAssets, which has filtered out the catalog and has no entry. The editor should handle the absence of a displayable asset or require one in its input contract.
- evidence: read
- severity: high
- fix: packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx, packages/prefs-editor/src/PrefSchemaEditor/useAssetView.ts
- size: design
- cause: unchecked assumption that the set contains a tree asset
- confidence: sure

## Switching assets leaves the old action selection in the Attributes pane
- where: packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx:231 (AssetEditor)
- scenario: In the AssetEditor story, select Undo in Actions, then choose Canvas in Assets. Structure and Live preview switch to Canvas, while Attributes still shows Undo until a structure or preview row is picked. The asset change should show the new root's attributes with the cleared selection.
- evidence: read
- severity: medium
- size: line
- cause: asset switch clears only the structure selection
- confidence: sure

## Read-only schema previews offer controls whose edits are rejected
- where: packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx:225 (AssetEditor)
- scenario: Open a read-only schema asset with a boolean pref and activate its preview switch. The control sends a default edit that editAsset silently rejects, so the switch cannot retain the value. The read-only preview should convey that its defaults cannot be edited.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx, packages/prefs-editor/src/PrefSchemaEditor/PreviewPane.tsx
- size: function
- cause: read-only status dropped at preview boundary
- confidence: sure

## Add group opens for locations where a Bundles asset rejects the new group
- where: packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx:173 (StructurePane)
- scenario: In a Bundles asset, select a bundle under a package and set maxDepth to 3. Add group opens and accepts a valid new key, but the group at depth 3 fails the bundle shape check, so the dialog closes without inserting it. Dragging a group to the same location is refused by the shape rule. The add tool should use that same rule.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx, packages/prefs-editor/src/PrefSchemaEditor/useNodeAdder.ts
- size: function
- cause: dialog add gate checks depth but omits shape
- confidence: sure

## Pageless top-level groups get page-shaped drag ghosts
- where: packages/prefs-editor/src/PrefSchemaEditor/NodeGhost.tsx:12 (nodeIsPage)
- scenario: Drag a top-level group with no as from the tree of a pageless layout into the preview workspace. The ghost uses a 176px page entry because the group is top-level, even though it is drawn inline in that layout and has no page rail entry. The ghost should use the inline group presentation.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/NodeGhost.tsx, packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx, packages/prefs-editor/src/PrefSchemaEditor/Palette.tsx, packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts
- size: function
- cause: page inference ignores pageless context
- confidence: sure

## The icon picker can focus an offscreen option
- where: packages/prefs-editor/src/PrefSchemaEditor/IconPicker.tsx:24 (IconPicker)
- scenario: Open Select icon with a glyph selected near the bottom of the installed icon list, then tab from Search icons to the list. The list points aria-activedescendant and its focus outline at the selected icon, but remains scrolled to the top, so the keyboard user sees no focused icon. The selected option should be brought into view when it becomes the active descendant.
- evidence: read
- severity: low
- size: function
- cause: scroll synchronization runs only on navigation keys
- confidence: sure

## The unit editor stores suffixes the number parser cannot read
- where: packages/prefs-editor/src/PrefSchemaEditor/UnitAttr.tsx:50 (UnitEditor)
- scenario: Paste an accepted suffix such as "cm " with a trailing space. The editor persists the literal key, but readNumber trims the input before matching suffixes, so even typing the suffix exactly as stored cannot select its conversion. The editor should normalize or reject names with trailing spaces.
- evidence: read
- severity: low
- size: function
- cause: suffix validation does not match parser whitespace handling
- confidence: sure

## Unplaced nodes cannot be dropped onto a properties preview
- where: packages/prefs-editor/src/PrefSchemaEditor/PreviewPane.tsx:77 (PreviewPane)
- scenario: Give PrefSchemaEditor a section schema and an unplaced group containing a number pref. The unplaced pref can be dragged into Structure, but dragging it onto Live preview never produces a destination, although the unplaced prop documents both destinations. SectionPreview never supplies a stage element for hit testing or draws a drop target.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/PreviewPane.tsx
- size: design
- cause: section preview branch discards all drop wiring
- confidence: sure

## The empty-menu notice misdiagnoses hidden registered actions
- where: packages/prefs-editor/src/PrefSchemaEditor/PreviewPane.tsx:97 (MenuPreview)
- scenario: Make a menu with one action, register that action, and set the action pref's hidden flag. The resolver omits the hidden row, so Live preview says no action named by the menu is registered. It should explain that there are no visible rows without claiming the registration is missing.
- evidence: read
- severity: low
- size: line
- cause: empty resolved menu treated as proof of missing registrations
- confidence: sure

## Locking Attributes does not disable custom controls through the form
- where: packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx:32 (Lockable)
- scenario: Supply a custom attribute renderer that respects the LeafContext disabled flag and renders a focusable role=button element with keyboard activation. On a read-only asset the renderer still receives an enabled context. The fieldset only disables native form controls and pointer-events blocks pointer input, so the custom control remains tabbable and can call setValue with Enter. The form should propagate its disabled state to the renderer.
- evidence: read
- severity: low
- size: function
- cause: read-only wrapper bypasses PrefsForm's disabled state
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

<!-- done: 10 findings, files read: 36 -->
