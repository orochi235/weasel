## Editing a dotted property also rewrites a non-value row at its prefix
- where: packages/prefs-editor/src/PrefSchemaEditor/defaults.ts:22 (leavesHolding)
- scenario: In a properties schema, put a label at `stroke` and a number at `stroke.width`. These keys can coexist because the label holds no value. Editing Width in the preview correctly changes its default but also writes an object into the label's default, which should remain undefined.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/defaults.ts
- size: line
- cause: matching path prefixes on non-value leaves
- confidence: sure

## A branch newly unplaced starts collapsed
- where: packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx:56 (UnplacedTree)
- scenario: With the unplaced pane already mounted, drag an expanded section containing settings off a page. Its new root path was absent from the one-time expansion snapshot, so the settings disappear behind a collapsed branch. Branches present on initial mount start open.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx
- size: function
- cause: expansion initialized from only the first row set
- confidence: sure

## Holding the preview can move its form horizontally in RTL
- where: packages/prefs-editor/src/PrefSchemaEditor/useHeldPlace.ts:26 (useHeldPlace)
- scenario: Set the editor's direction to RTL with a narrow preview bar centered in a wider stage, then start a drag. The hook measures from the physical left and the held CSS applies that distance from the logical right. With unequal side offsets, such as an overflowing bar, the form moves as dragging starts and hit-testing reads the shifted rows.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/useHeldPlace.ts, packages/prefs-editor/src/PrefSchemaEditor/PrefSchemaEditor.module.css
- size: function
- cause: physical offset applied as a logical margin
- confidence: likely

## Dragging an object section to Unplaced offers a drop that throws
- where: packages/prefs-editor/src/PrefSchemaEditor/useTreeDragOut.ts:28 (useTreeDragOut)
- scenario: In a paged dialog, drag a section from inside an open object setting onto Unplaced. `mayUnplace` treats sections as eligible, so the pane lights up and release sends the section to the group root. The move rejects that parent because a group cannot contain a section.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useTreeDragOut.ts, packages/prefs/src/edit/loose.ts
- size: line
- cause: eligibility omits destination kind compatibility
- confidence: sure

## Add Group offers placements the Bundles asset rejects
- where: packages/prefs-editor/src/PrefSchemaEditor/useNodeAdder.ts:43 (useNodeAdder)
- scenario: Select a bundle in the Bundles asset and use Add Group. The dialog accepts the name and closes, but the new group would be at depth three, so editAsset silently discards the edit. The palette's drop rule disallows that placement.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useNodeAdder.ts, packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx
- size: function
- cause: add command bypasses bundle shape rule
- confidence: sure

## An acknowledgement can consume two different submissions
- where: packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:146 (useDocument)
- scenario: Submit an edit and let that promise resolve. Edit again and submit with a pending promise. While it is pending, update the baseline to the first submission and signal `taken`. The effect consumes the first receipt. When the second promise resolves with `taken` still true, it reuses that acknowledgement, clears history again and drops the second receipt before the host takes it.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts
- size: design
- cause: acknowledgements counted without tracking consumption
- confidence: sure

## A top-level section is accepted as a drop under a group root
- where: packages/prefs-editor/src/PrefSchemaEditor/previewDrop.ts:91 (treeTakesNew)
- scenario: Ask the tree's drop rule whether a properties section can be placed at the root of a paged dialog. Because a section is considered non-loose, the early return approves it even though that root holds groups and cannot contain sections. This disagrees with previewTarget, which checks fitsUnder before its page restriction.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/previewDrop.ts
- size: line
- cause: page restriction substitutes for parent compatibility
- confidence: sure

## A layout link drag previews a different pointer from the one it drops
- where: packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts:103 (landing)
- scenario: In a layout, start an Alt+Cmd drag (Alt+Ctrl off Apple platforms) on a pointer whose layout key is `gridControl` and whose setting is `view.grid`. The drag synthesizes a pointer to `gridControl`, which the preview tries to resolve against the dialog. On release, the layout edit copies the original pointer to `view.grid`, so a drag can show a missing or different setting immediately before installing the correct one.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts, packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx
- size: function
- cause: preview uses value-link policy for layout copies
- confidence: sure

## Undo restores only the visible asset's portion of its selection snapshot
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetView.ts:94 (stepped)
- scenario: Select a row in asset A, switch to B and edit it, then return to A and select a different row. Undo the B edit from A. The history snapshot contains the earlier A selection, but stepping switches to B and stores the later A selection in selectedIn. The next edit records that later A selection even though undo restored a snapshot with the earlier one.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/useAssetView.ts
- size: function
- cause: history restores shown paths without restoring per-asset selection memory
- confidence: sure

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

<!-- done: 9 findings, files read: 36 -->
