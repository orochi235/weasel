## useAssetChanges rebuilds its result, and re-reports, on every render when the host's `sends` is an inline function
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:68 (useAssetChanges)
- scenario: a host renders `<AssetEditor sends={(a) => a.kind !== 'catalog'} onChangedAssets={setChangedIds} …/>`, with `sends` as an inline arrow. `sends` is a `useMemo` dependency, so every render builds a new `changes` object with a new `ids` Set. The effect keyed on `ids` then calls `report` again. The host's `setChangedIds(newSet)` re-renders it, which makes a new `sends`, and so on: an endless render loop. Even a host whose `report` doesn't set state gets reported to on every render, not "on mount, and again whenever the set is another one". The hook takes `same` so that a host making its asset set anew each render keeps identity, but `sends` gets no such guard. What should happen: `ids` (and the rest) keep their identity while the changed set is the same, whatever identity `sends` has.
- evidence: read (AssetEditor.tsx:144 passes the host's `sends` and `onChangedAssets` props straight through)
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts
- size: function
- cause: unstable callback in memo deps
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

<!-- done: 1 findings, files read: 36 -->
