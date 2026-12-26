## Shared alias definitions make valid alias targets disappear
- where: packages/prefs-editor/src/PrefSchemaEditor/aliasChoices.ts:12 (aliasChoices)
- scenario: A host reuses one alias object at two keys, both pointing to a third leaf. Select the first alias and try to point it at the second. The cycle check treats both slots as edited because their objects are identical and hides the valid option. The second slot would still point to the third leaf.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts
- size: function
- cause: leaf identity substitutes for slot identity
- confidence: sure

## Deleting a structure row can hand selection to a different tree
- where: packages/prefs-editor/src/PrefSchemaEditor/heirAfter.ts:12 (heirAfter)
- scenario: Keep an unplaced root setting after two root pages. Delete the second page with the filter cleared. The successor walk includes the unplaced setting even though the structure tree omits it, so selection can land on that setting instead of following structure focus to the remaining page.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/assetEdits.ts, packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx
- size: function
- cause: successor calculated over the full schema
- confidence: sure

## Action groups added inside a folded catalog branch are selected out of sight
- where: packages/prefs-editor/src/PrefSchemaEditor/useActionCatalog.ts:86 (addGroup)
- scenario: Select a nested action, fold its containing group while keeping the selection, then add a group. The new sibling is selected but its ancestor stays folded. The selected row is invisible.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/useActionCatalog.ts
- size: function
- cause: selection and catalog folds are independent
- confidence: likely

## The preview jumps sideways when a drag starts in RTL
- where: packages/prefs-editor/src/PrefSchemaEditor/useHeldPlace.ts:26 (useHeldPlace)
- scenario: Use the editor in an RTL host and start a drag in a centered preview. The measured x is the physical offset from the left edge, but the held preview applies it as margin-inline-start, which is on the right. With an asymmetric position, the preview moves just as the drop hit test starts using it.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/PrefSchemaEditor.module.css
- size: line
- cause: physical coordinate applied as a logical margin
- confidence: sure

## A pending rail hover opens a page after switching assets
- where: packages/prefs-editor/src/PrefSchemaEditor/usePreviewDropZone.ts:64 (usePreviewDropZone)
- scenario: Hover a rail page with a drag long enough to schedule opening, then switch assets through the host before 500 ms without moving the pointer. The pending callback selects the old page path in the new asset, potentially replacing its selection if both assets use the same page key. The hover belongs to the old preview.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx
- size: function
- cause: hover timer is scoped to the editor mount
- confidence: likely

## An acceptance can be applied to two different submissions
- where: packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:114 (useDocument)
- scenario: Submit A and let its promise resolve without marking it taken. Submit B, then publish B as the new baseline with taken=true while B's promise is pending. The effect consumes A against B's baseline and clears history. When B resolves, the same acceptance consumes B again, so reconciliation runs on a value already transformed using the wrong submitted snapshot.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts
- size: design
- cause: acceptance counters do not identify the accepted submission
- confidence: sure

## New unplaced branches start folded even if the reader never folded them
- where: packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx:56 (UnplacedTree)
- scenario: Start with an empty Unplaced area, then drag a populated group off its page into it. The branch arrives after the initial expanded set was made. Its children are hidden until manually expanded, whereas a branch present at mount is open by default.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx
- size: function
- cause: expansion defaults captured only at mount
- confidence: sure

## Preview drag paths lose sections inside object preferences
- where: packages/prefs-editor/src/PrefSchemaEditor/previewDrop.ts:21 (previewTarget)
- scenario: A dialog page has an object pref with a field stored in a nested section. The preview reports the field by its value path, which omits the section key. Splitting that path into tree steps fails to find the row, so dropping next to the visible field is refused. Drag pickup in the same preview makes the same conversion.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts
- size: function
- cause: value paths interpreted as tree paths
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
