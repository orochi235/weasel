## A preview drag shifts its anchored content in RTL
- where: packages/prefs-editor/src/PrefSchemaEditor/useHeldPlace.ts:26 (useHeldPlace)
- scenario: In an RTL editor, begin dragging with a centered preview whose physical left and right gaps differ, for example after horizontally scrolling an oversized form. The hook measures the physical left offset but the held stage applies it to the right margin with margin-inline-start. The form moves under the pointer when it should remain anchored.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/PrefSchemaEditor.module.css
- size: line
- cause: physical measurement applied to logical inset
- confidence: sure

## A newly unplaced group starts folded
- where: packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx:56 (UnplacedTree)
- scenario: With the Unplaced tree mounted, drag a nested section off its page. Its new top-level path is absent from the initial expanded set, so its children disappear behind a fold the reader never chose. The unplaced list should open newly appearing branches by default while preserving existing folds.
- evidence: read
- severity: low
- size: function
- cause: expansion initialized only on mount
- confidence: sure

## Deleting a visible row can select an unrelated unplaced node
- where: packages/prefs-editor/src/PrefSchemaEditor/heirAfter.ts:12 (heirAfter)
- scenario: Delete the last page of an unfiltered dialog that also has a loose root-level pref. The heir walk includes the loose pref alongside pages, although the Structure tree puts it in Unplaced. The selected heir can be that pref even though Structure focus has no remaining row.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/assetEdits.ts
- size: function
- cause: heir walk uses the full schema instead of visible tree rows
- confidence: sure

## Adding a group inside a bundle silently discards the new group
- where: packages/prefs-editor/src/PrefSchemaEditor/useNodeAdder.ts:45 (useNodeAdder)
- scenario: In Bundles, select a bundle and use Add group with maxDepth set to 3. The adder chooses the selected bundle as the parent and uses generic addNode. Asset editing rejects the resulting invalid bundle shape, while the dialog still closes and the adder selects the nonexistent path.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx
- size: function
- cause: add dialog bypasses bundle shape rules
- confidence: sure

## A pending rail hover changes selection after the preview becomes read-only
- where: packages/prefs-editor/src/PrefSchemaEditor/usePreviewDropZone.ts:67 (usePreviewDropZone)
- scenario: Hold a drag on an inactive page's rail entry, then have the host switch the asset to read-only before the 500 ms dwell expires. With the pointer stationary the old timer still opens the page and selects it even though the preview now refuses the drop. The pending hover should be invalidated when the destination locks.
- evidence: read
- severity: low
- size: function
- cause: hover timer invalidated by pointer events and unmount only
- confidence: sure

## A narrow preview changes width when a drag starts
- where: packages/prefs-editor/src/PrefSchemaEditor/useHeldPlace.ts:26 (useHeldPlace)
- scenario: Narrow the editor until the preview dialog shrinks to fit between the stage's 24 px paddings. Begin a drag. The held style removes both paddings and restores only the starting offset, leaving another 24 px for the dialog's flex basis. A constrained dialog widens and can reflow its rows while the pointer is stationary.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/PrefSchemaEditor.module.css
- size: function
- cause: holding the origin changes available layout width
- confidence: sure

## A dotted field key in an open object cannot be dragged in the preview
- where: packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts:75 (usePreviewDrag)
- scenario: Add a field with key stroke.width to an open object under a dialog page. The add dialog allows dotted field keys under that object. The rendered field's value path ends in .stroke.width, but splitting every dot looks for two tree children where the object has one child keyed stroke.width. The field cannot be picked up, and adjacent preview drops use the same mismatched lookup.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/previewDrop.ts
- size: function
- cause: value paths split as though every segment were a tree key
- confidence: sure

## Dropping a waiting group can leave its descendants folded
- where: packages/prefs-editor/src/PrefSchemaEditor/usePaletteDrop.ts:57 (usePaletteDrop)
- scenario: Drag a waiting group that contains another group into Structure. The drop opens the inserted root and its ancestors, but every inserted branch below it is absent from expanded, even when all other branches are open. The inserted subtree arrives with its deeper contents hidden.
- evidence: read
- severity: low
- size: function
- cause: expansion only includes the inserted root and its ancestors
- confidence: likely

## Files read

packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx
packages/prefs-editor/src/PrefSchemaEditor/aliasChoices.ts
packages/prefs-editor/src/PrefSchemaEditor/assetEdits.ts
packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx
packages/prefs-editor/src/PrefSchemaEditor/attributeForm.ts
packages/prefs-editor/src/PrefSchemaEditor/attributeKey.ts
packages/prefs-editor/src/PrefSchemaEditor/attributeRenderers.tsx
packages/prefs-editor/src/PrefSchemaEditor/autoValueRenderer.tsx
packages/prefs-editor/src/PrefSchemaEditor/defaults.ts
packages/prefs-editor/src/PrefSchemaEditor/editorActions.ts
packages/prefs-editor/src/PrefSchemaEditor/editorPrefs.tsx
packages/prefs-editor/src/PrefSchemaEditor/heirAfter.ts
packages/prefs-editor/src/PrefSchemaEditor/iconPickerModel.ts
packages/prefs-editor/src/PrefSchemaEditor/nodeIcon.tsx
packages/prefs-editor/src/PrefSchemaEditor/paneWidths.ts
packages/prefs-editor/src/PrefSchemaEditor/panelPaths.ts
packages/prefs-editor/src/PrefSchemaEditor/pointerDrag.fixture.ts
packages/prefs-editor/src/PrefSchemaEditor/previewDrop.ts
packages/prefs-editor/src/PrefSchemaEditor/rowSearch.ts
packages/prefs-editor/src/PrefSchemaEditor/structureRows.tsx
packages/prefs-editor/src/PrefSchemaEditor/treeDropRules.ts
packages/prefs-editor/src/PrefSchemaEditor/treeRows.fixture.ts
packages/prefs-editor/src/PrefSchemaEditor/useActionCatalog.ts
packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts
packages/prefs-editor/src/PrefSchemaEditor/useAssetView.ts
packages/prefs-editor/src/PrefSchemaEditor/useBundleView.tsx
packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts
packages/prefs-editor/src/PrefSchemaEditor/useEditorSelection.ts
packages/prefs-editor/src/PrefSchemaEditor/useHeldPlace.ts
packages/prefs-editor/src/PrefSchemaEditor/useNodeAdder.ts
packages/prefs-editor/src/PrefSchemaEditor/usePaletteDrop.ts
packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts
packages/prefs-editor/src/PrefSchemaEditor/usePreviewDropZone.ts
packages/prefs-editor/src/PrefSchemaEditor/useRowMarks.tsx
packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts
packages/prefs-editor/src/PrefSchemaEditor/useTreeDragOut.ts

<!-- done: 8 findings, files read: 36 -->
