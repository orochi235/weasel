## useAssetChanges recomputes every change and re-reports on each render when a host's `sends` is not stable
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:65 (useAssetChanges)
- scenario: `AssetEditor` takes `sends` as a public prop and passes it through. A host that writes `sends={(a) => a.kind !== 'catalog'}` inline hands over a new function every render. `sends` is in the `useMemo` deps, so every render reruns `assetSetChanges` (a full diff of the asset set) and makes a fresh `ids` Set. The `[ids, reported]` effect then calls `onChangedAssets` on every render. If the host keeps those ids in state, each report sets new state, which renders again, which makes a new `sends`: the editor loops. The memo should depend on what `sends` picks, not on the closure's identity: keep it in a ref, or key the memo on the ids it selects.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts
- size: function
- cause: closure identity in memo deps
- confidence: likely

## useSelectedNodes pairs each target with the wrong node when one target names no node
- where: packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts:15 (useSelectedNodes, ownPaths)
- scenario: `nodes` is `targets` with the missing nodes filtered out. `ownPaths` then indexes `nodes[i]` by the position in `targets`. With targets `[gone, a, b]`, the code pairs path `gone` with node `a` and path `a` with node `b`, and never reads `b`'s own value paths. The condition editors' `exclude` list is then wrong. The same gap makes `aliases.length === nodes.length` count only the live nodes. This happens only when a target path has no node in the shown schema, for example in a render between an edit and the selection catching up, so it is rarely reached.
- evidence: read
- severity: low
- size: line
- cause: index into filtered array
- confidence: sure

## useAssetView keeps the old asset's open rows, and saves them as the new asset's folds, when the shown asset leaves the set
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetView.ts:37 (useAssetView)
- scenario: The host drops the shown asset, or turns it into one that is not a tree asset. `asset` then falls back to `shownAssets(assetSet)[0]`, but `assetId` and `expanded` keep the old asset's state. The fold-saving effect then runs with the new `asset.id` and the old `expanded`. It stores every foldable row of the new asset that the old set did not hold as folded, and the new tree draws with almost every row closed. Unlike a switch through `showing`, this fallback never calls `startOpen` for the asset now shown.
- evidence: read
- severity: low
- size: function
- cause: fallback asset without resetting its view state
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

<!-- done: 3 findings, files read: 36 -->
