## Copying an object section to the dialog root throws
- where: packages/prefs-editor/src/PrefSchemaEditor/treeDropRules.ts:26 (takes)
- scenario: Alt-drag a section inside an open object leaf to the gap between two dialog pages. The root check accepts it because isLoose returns false for sections. The copy then throws in checkFits because only groups nest at the dialog root. The tree should refuse the target.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the page-placement check bypasses the parent-child kind check
- confidence: sure

## Add Group offers placements the Bundles asset refuses
- where: packages/prefs-editor/src/PrefSchemaEditor/useNodeAdder.ts:44 (useNodeAdder)
- scenario: Select an existing bundle and use the structure toolbar to add a group. The dialog closes and selection is sent to the proposed child, but editAsset rejects the nested group. The add command should offer a valid placement or be disabled.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx
- size: function
- cause: the add dialog ignores the shape rule used for drops
- confidence: sure

## Newly added branches in Unplaced start closed
- where: packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx:56 (UnplacedTree)
- scenario: While Unplaced is mounted, move a populated group off its page into Unplaced. Its children are hidden until the user opens it, even though Unplaced starts with every existing branch open and the user never folded this one.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/rowSearch.ts
- size: function
- cause: expansion records the initial branch IDs instead of the branches explicitly folded
- confidence: sure


## The preview loses the tree address of a dotted object field
- where: packages/prefs-editor/src/PrefSchemaEditor/previewDrop.ts:22 (previewTarget)
- scenario: Add a field keyed `stroke.width` inside an open object on a dialog page, which the Add Pref dialog allows. A preview mark at `page.appearance.stroke.width` is treated as four tree steps although `stroke.width` is one key. The preview refuses a drop next to that field and pressing its label cannot pick it up.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts
- size: function
- cause: value paths are split as though every step were a separate schema key
- confidence: sure

## A right-to-left preview jumps when a drag pins it
- where: packages/prefs-editor/src/PrefSchemaEditor/useHeldPlace.ts:26 (useHeldPlace)
- scenario: In an RTL editor, start dragging in a preview whose centered child has unequal left and right gaps, such as a wide preview using safe alignment. The stored offset is measured from the physical left. The held layout applies it from the right, moving the preview and its drop targets. The child should stay at its measured position.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/PrefSchemaEditor.module.css
- size: function
- cause: a physical left offset feeds an inline-start margin
- confidence: sure

## One acceptance can consume two submissions
- where: packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:146 (send)
- scenario: Submit A and let its promise finish. Make another edit and start B while A still awaits acceptance. The host incorporates A and flips taken to true while B is in flight. The effect correctly consumes A, but when B finishes the same counter increment also consumes B against the baseline containing only A, discarding B's edit when it should remain in the draft.
- evidence: read
- severity: high
- fix:
- size: function
- cause: a send treats an already-used acceptance as its own
- confidence: sure

## Restoring a draft emits it twice under Strict Mode
- where: packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:89 (useDocument)
- scenario: Mount the editor under React Strict Mode with a saved draft. The mount-effect replay calls the host's onChange again with the same restored draft and runs stack restoration again. The hook promises one handoff, so a host that responds to each onChange sees a duplicate restore.
- evidence: read
- severity: low
- fix:
- size: line
- cause: draft restoration has no once-per-mount guard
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
<!-- done: 7 findings, files read: 36 -->
