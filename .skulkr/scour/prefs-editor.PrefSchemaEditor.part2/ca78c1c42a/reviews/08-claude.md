## A tree drag the preview never accepts leaves the preview's held drop drawn after the drag ends
- where: packages/prefs-editor/src/PrefSchemaEditor/useTreeDragOut.ts:38 (onDragOutside)
- scenario: drag a structure-tree row out over the live preview at a spot where it cannot land (or while the asset is read-only). `outside.over` sets the zone's `drop` to `heldDrop(...)` (non-null: placeholders where the nodes sit) and returns false, so this returns false. `useTreeDrag` (packages/ui/src/components/Tree/useTreeDrag.ts:167-169, 132-135) treats the drag as not taken and calls `onDragOutside(ids, null)` only when `outside.current` is set, which happens only after a `true`. If the pointer then goes back into the tree or is let go there, `outside.end()` never runs, so the preview keeps drawing the held drop (the dragged nodes as placeholders) after the drag is over, until some later drag ends. It should call `end()` once the drag leaves or ends whenever `over` was called, whatever `over` answered.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useTreeDragOut.ts (or packages/ui/src/components/Tree/useTreeDrag.ts, so it tells the outside about a leave after any outside call)
- size: function
- cause: end only signalled after an accepted over
- confidence: likely

## An inline `sends` makes useAssetChanges rebuild everything and call `report` on every render
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:82 (useAssetChanges)
- scenario: `sends` is a host prop (`AssetEditorProps.sends`, AssetEditor.tsx:88/144) that is passed straight into the memo's deps. A host writing `sends={(a) => a.kind !== 'catalog'}` hands over a new function on each render. The memo then reruns `assetSetChanges` on every render, `ids` is a new Set each time, and the effect calls `onChangedAssets` on every render. A host that keeps those ids in state (`setChanged(ids)`) re-renders, passes a new `sends`, and loops without end. `ids` does not depend on `sends` at all. Fix: read `sends` through `useLatest`, or keep `ids` stable while its contents stay the same.
- evidence: read
- severity: medium
- size: function
- cause: unstable callback in memo deps feeds an effect
- confidence: likely

## When the shown asset leaves the asset set, the view shows the first asset with the old asset's open rows, and saves those folds under the new asset's id
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetView.ts:38 (useAssetView)
- scenario: a host removes, or turns into a non-tree asset, the asset the editor is showing. `assetId` state stays at the gone id, and `asset` falls back to `shownAssets(assetSet)[0]`. But `expanded` still holds the old asset's paths, so most of the new asset's rows draw folded, and the fold effect (lines 45-47) writes `foldablePaths(newSchema)` minus those stale paths into storage as the new asset's folds, so they stay folded on later visits too. Selection paths also carry over and select whatever has the same paths in the new asset. It should switch the way `showing` does (reset expanded with `startOpen` and clear the selection) when the fallback kicks in.
- evidence: read
- severity: low
- size: function
- cause: fallback asset without resetting per-asset view state
- confidence: likely

## The pair editor's "Add field…" offers fields already paired, so a field can be paired twice
- where: packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx:88 (PairEditor)
- scenario: a leaf is paired with `a`. Pick `a` again in "Add a paired field": `write([...partners, 'a'])` stores `with: ['a', 'a']`, a row that holds the same field twice. The add select's `options` should leave out the paths already in `partners`, or `write` should drop duplicates.
- evidence: read
- severity: low
- size: line
- cause: unfiltered option list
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

<!-- done: 4 findings, files read: 36 -->
