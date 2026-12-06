## `ownPaths` pairs each target with the wrong node once any target names no node
- where: packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts:14 (useSelectedNodes)
- scenario: `nodes` drops the targets that name no node, then `ownPaths` indexes it by the target's position (`nodes[i]`). With targets `['gone', 'a', 'b']`, `valuePathsAt(schema, 'a', <node b>)` runs, `'b'` gets `undefined` and is skipped. The condition editor's exclude list then names the wrong value paths, so a node can be offered a condition on its own field, or kept from a field it doesn't hold. Selections normally pass through `livePaths`, so this is reached only when a caller hands in a stale target.
- evidence: read
- severity: low
- size: line
- cause: filtered array indexed by unfiltered position
- confidence: sure

## An inline `sends` predicate reports the changed assets on every render
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:83 (useAssetChanges)
- fix: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts, packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx
- scenario: A host renders `<AssetEditor sends={(a) => a.kind !== 'catalog'} onChangedAssets={…} />`. `sends` is in the `useMemo` deps, so every render recomputes `assetSetChanges` and builds a new `ids` Set. The effect then calls `report` again with the same ids. The doc says `report` fires "on mount, and again whenever the set is another one", and the `same` check exists so that what the panes get keeps its identity. The function identity of `sends` defeats both, and every pane that reads `changes` rerenders too. `PrefSchemaEditor` passes a module constant, but `sends` is a public `AssetEditor` prop.
- evidence: read
- severity: low
- size: function
- cause: caller-supplied callback used as a memo dependency
- confidence: sure

## An Alt+Cmd alias drag over the preview rebuilds the form on every pointer move
- where: packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts:91 (usePreviewDrag, `landing`)
- fix: packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts, packages/prefs-editor/src/PrefSchemaEditor/previewDrop.ts
- scenario: While an alias drag is held over the live preview, `landing(ev)` calls `aliasOf(schema(), path)` on each move and gets a new node every time. `sameDrop` compares `nodes` by identity (`sameList`), so the drop never matches the last one. `setDrop` stores a new drop on every pointermove and the whole preview form rerenders, even with the pointer resting on one mark. Move and copy drags keep their node identity and skip that work.
- evidence: read
- severity: low
- size: line
- cause: alias node rebuilt for each event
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
