## An inline `sends` predicate rebuilds the changes every render and re-fires `onChangedAssets` each time
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:65 (useAssetChanges)
- scenario: a host passes `sends={(a) => a.kind !== 'catalog'}` to `AssetEditor` (which forwards it unchanged, AssetEditor.tsx:144) together with `onChangedAssets={setChangedIds}`. `sends` is a fresh function every render and sits in the `useMemo` deps, so every render builds a new `changes` with a new `ids` Set. The effect keyed on `ids` then calls `report` on every render, not only "on mount, and again whenever the set is another one". A host that stores the ids in state (`setState(newSet)`, which is never `Object.is`-equal) re-renders the editor, which reports again: a render loop. Even without one, `all`, `text`, `sent` and `exported` lose their identity on every render, which the doc comment says this hook exists to prevent ("so what the panes are handed keeps its identity").
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts
- size: function
- cause: unstable callback in memo deps, report keyed on a Set's identity
- confidence: likely

## The pairing editor's "Add field…" offers fields already paired, so one field can be paired twice
- where: packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx:90 (PairEditor)
- scenario: a leaf paired `with: 'a'`. The "Add a paired field" select still lists `a`, and picking it writes `with: ['a', 'a']`. Each per-row select can also be switched to a path another row already holds. `write` filters out only `''`, never duplicates, so the schema stores a pairing that names the same partner twice. It should either leave already-paired paths out of the options or drop duplicates in `write`.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx
- size: line
- cause: options not filtered by partners; no dedupe in write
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
