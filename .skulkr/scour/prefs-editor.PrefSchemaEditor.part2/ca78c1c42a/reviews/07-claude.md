## useAssetChanges recomputes every change and re-reports on every render when a host passes `sends` inline
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:84 (useAssetChanges)
- scenario: a host renders `<AssetEditor sends={(a) => a.kind !== 'catalog'} onChangedAssets={report} …>` (an inline predicate, as `AssetEditor.tsx:144` passes the prop straight through). Every render gives a new `sends`, so the `useMemo` keyed on `[base, current, origins, sends]` reruns `assetSetChanges` over the whole asset set and builds a new `ids` Set, and the effect on `[ids]` calls `report` again. The doc promises `report` runs on mount "and again whenever the set is another one", and `same` exists so the panes keep identity under a host that rebuilds its props; here `report` fires on every render and every pane handed `changes` re-renders. Should be: read `sends` through a latest ref (or key the memo on what it selects) so only a new asset set recomputes.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts
- size: function
- cause: unstable callback in memo deps
- confidence: likely

## useSelectedNodes pairs each target with the wrong node once any target names no node
- where: packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts:16 (useSelectedNodes)
- scenario: `nodes` is `targets.map(nodeAt).filter(defined)`, so a target with no node shifts every later node down an index; `ownPaths` then reads `nodes[i]` beside `targets[i]` and calls `valuePathsAt(schema, targets[i], nodes[i])` with the next target's node (and drops the last one). With targets `['gone', 'a', 'b']` it asks for `'a'`'s value paths using `'b'`'s node, and skips `'b'` entirely, so the condition editors' `exclude` list names the wrong paths. Should be: keep the map unfiltered for the index pairing (or pair before filtering).
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts
- size: line
- cause: filtered array indexed by unfiltered index
- confidence: likely

## PairEditor lets the same field be added twice to a pairing
- where: packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx:89 (PairEditor)
- scenario: a leaf paired `with: 'size'`; pick "size" again in "Add field…" (its options are every field, the ones already paired included). `write([...partners, 'size'])` stores `with: ['size', 'size']`, and the pref's row draws the same partner twice. Should be: leave already-paired paths (and the pref itself) out of the add select's options, or dedupe in `write`.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx
- size: line
- cause: no dedupe of partners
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

<!-- done: 3 findings, files read: 36 -->
