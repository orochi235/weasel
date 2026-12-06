## A structure-tree drag whose last outside move the preview refused never ends the preview's drag, so its held drop stays drawn
- where: packages/prefs-editor/src/PrefSchemaEditor/useTreeDragOut.ts:40 (onDragOutside)
- scenario: drag a row out of the structure tree over the live preview (or any spot outside the tree that is not a valid preview target, e.g. the attributes pane). `outside.over` runs, sets the preview's `drop` to `heldDrop(...)` (non-null under a group root), and returns false. `useTreeDrag` (packages/ui/src/components/Tree/useTreeDrag.ts:167-169, 132-135) records the drag as outside only when the answer is true, and calls `onDragOutside(ids, null)` on leave or end only when it was recorded. So when the drag then goes back into the tree, or ends there or anywhere else, `outside.end()` never runs. `drop` stays non-null after the drag is over: the preview keeps drawing the dragged nodes as held placeholders, `useHeldPlace(stage, !!drop)` keeps the stage pinned (PreviewPane.tsx:116/167), and `beforeOpening` is never cleared. It should end as soon as the preview stops taking the drag. `UnplacedTree` avoids this only because it returns true whatever the preview says.
- evidence: read
- severity: high
- fix: packages/prefs-editor/src/PrefSchemaEditor/useTreeDragOut.ts
- size: line
- cause: outside.over side effect not undone when it answers false
- confidence: sure

## `useAssetChanges` rebuilds and re-reports its changes on every render when the host passes `sends` inline
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:84 (useAssetChanges)
- scenario: a host renders `<AssetEditor sends={(a) => a.kind !== 'catalog'} onChangedAssets={setChangedIds} …>`. `AssetEditor` hands `sends` straight through (AssetEditor.tsx:144). `sends` is a memo dependency, so every render builds a new `changes` object with a new `ids` Set. The effect on `[ids]` then calls `report` on every render. When the host stores the ids in state, each report re-renders the host, which makes a new `sends`, which makes a new `ids`, which reports again: an endless render loop. Even without the loop, every render recomputes `assetSetChanges` and `changesText` over the whole set. The doc says `report` is called "whenever the set is another one". The fix is to read `sends` through a latest ref, or report only when the ids' contents change.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts
- size: function
- cause: unstable callback prop in memo deps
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

<!-- done: 2 findings, files read: 36 -->
