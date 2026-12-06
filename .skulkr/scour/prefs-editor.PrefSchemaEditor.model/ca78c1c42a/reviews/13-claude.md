## useAssetChanges recomputes every change and re-reports on every render when a host passes `sends` inline
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:75 (useAssetChanges)
- scenario: a host renders `<AssetEditor sends={(a) => a.kind !== 'catalog'} onChangedAssets={…} />`, a fresh function each draw. `sends` is in the `useMemo` deps, so every host render reruns `assetSetChanges` over the whole set and builds a new `ids` Set. The effect keyed on `ids` then calls `report` (`onChangedAssets`) on every render, not only "whenever the set is another one" as the docstring promises. The `same` guard is meant to keep the panes' inputs stable under a host that rebuilds its asset set each draw, and this undoes it for exactly that kind of host. Expected: what `sends` picks only matters per asset, so hold it through a ref (`useLatest`) or key the memo and `ids` on what it selects. The only caller in the repo (`PrefSchemaEditor`'s module-level `sendsSchema`) is stable, so only external hosts of the public `AssetEditor` reach this.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts
- size: function
- cause: callback prop in memo deps
- confidence: likely

## useSelectedNodes pairs `targets[i]` with the wrong node once any target names no node
- where: packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts:13 (useSelectedNodes, `ownPaths`)
- scenario: `nodes` is `targets.map(nodeAt).filter(defined)`, so it is compacted. `ownPaths` then indexes it by the position in `targets` (`nodes[i]`). Say `targets = ['gone', 'a', 'b']` and `'gone'` names no node: `valuePathsAt(schema, 'gone', node of 'a')` and `valuePathsAt(schema, 'a', node of 'b')` run, and `'b'` is skipped. The excluded "own paths" handed to the condition editor are then wrong. Expected: pair each target with its own `nodeAt` result before filtering. In practice targets come through `livePaths`, so the reachable case is a transient one (a schema that changed before the selection was refiltered).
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
