## Settings and Parts lists hide filter matches inside a branch the reader folded, and start new branches folded
- where: packages/prefs-editor/src/PrefSchemaEditor/SettingsTree.tsx:69 (SettingsTree), packages/prefs-editor/src/PrefSchemaEditor/PartsList.tsx:70 (PartsList)
- scenario: In a layout's shelf, fold the "View" group of the Settings list, then type "grid" in the structure filter. `seekRows` keeps the `view` branch and its `grid` row, but the Tree is uncontrolled (`defaultExpandedIds={open}`), so `view` stays folded and the match is hidden. The list shows no "Nothing matches." either. The Structure tree (`StructurePane.tsx`, `expandedIds={sought !== '' ? treeBranchIds(shown) : expanded}`) and the Actions list (`ActionList.tsx:72`) open every branch while a filter is set, so the same question gets two answers. Also, `defaultExpandedIds` is read only at mount. These lists stay mounted when the shown asset or `over` changes, so branches that show up later (another dialog's groups, new parts) start folded, unlike ActionList's "a group made or moved since starts open".
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/SettingsTree.tsx, packages/prefs-editor/src/PrefSchemaEditor/PartsList.tsx (follow ActionList's folded-set + `expandedIds` pattern, ideally shared)
- size: function
- cause: uncontrolled expansion where sibling lists control it
- confidence: likely

## NumberText commits on every blur, even when the text is unchanged
- where: packages/prefs-editor/src/PrefSchemaEditor/NumberText.tsx:24 (commit)
- scenario: Tab through the Unit fields of a number pref (Scale, Offset, Places, or an accepted suffix's scale). `commit` runs on blur with `draft === shown` and calls `onCommit(value)` anyway. Enter followed by blur commits twice. In `UnitEditor` each call runs `ctx.setValue(tidy({...unit, ...patch}))`, which builds a new unit object, so leaving a field you never edited writes the attribute again. That costs an edit through `writeAll` → `doc.commit`, and possibly an undo step with no visible change. It should do nothing when the trimmed draft equals the shown text.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/NumberText.tsx
- size: line
- cause: no unchanged-text guard before onCommit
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

<!-- done: 2 findings, files read: 36 -->
