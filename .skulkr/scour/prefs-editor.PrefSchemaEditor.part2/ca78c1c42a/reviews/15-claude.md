## useAssetChanges recomputes every change and re-reports the changed ids on every render when a host passes `sends` inline
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:84 (useAssetChanges)
- scenario: `AssetEditor` forwards its `sends` prop straight into this hook (AssetEditor.tsx:144). A host writing `<AssetEditor sends={(a) => a.kind !== 'catalog'} onChangedAssets={…} />` gives a new function each render, so the `useMemo` keyed on `sends` reruns `assetSetChanges` over the whole asset set on every render, and `ids` is a new `Set` each time, so the `[ids]` effect calls `onChangedAssets` after every render. The doc promises a report only "whenever the set is another one", and the hook goes out of its way (`same`) to keep identity under a host that rebuilds its inputs each draw. A host that sets state in `onChangedAssets` then loops renders. Should hold `sends` through `useLatest` (as `report` is) or key the memo on what it selects.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts
- size: function
- cause: unstable callback in memo deps
- confidence: likely

## useSelectedNodes pairs each target with the wrong node once any target names no node
- where: packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts:15 (useSelectedNodes, `ownPaths`)
- scenario: `nodes` is `targets.map(nodeAt).filter(defined)`, so it is compacted, but `ownPaths` reads `nodes[i]` by the index of `targets`. With targets `['a', 'gone', 'b']` (a stale path for one render after a remove/undo, before `livePaths` catches up, or any caller passing unfiltered paths), `'b'` is paired with `undefined` and `'gone'` with node `b`, so `valuePathsAt(schema, 'gone', b)` yields wrong own paths and `b`'s own paths are dropped from the condition editor's exclusions. Should look the node up per target instead of indexing the filtered list.
- evidence: read
- severity: low
- size: line
- cause: index into a filtered array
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

<!-- done: 2 findings, files read: 36 -->
