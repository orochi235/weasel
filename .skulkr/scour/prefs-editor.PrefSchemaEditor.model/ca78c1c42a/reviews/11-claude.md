## An inline `sends` makes `useAssetChanges` rebuild every render and call `report` (onChangedAssets) on every render
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:68 (useAssetChanges)
- scenario: a host rendering `AssetEditor` directly passes `sends={(a) => a.kind === 'schema'}` inline and an `onChangedAssets` that stores the ids in state. `sends` is in the `useMemo` deps, so every render builds a new `changes` with a new `ids` Set. The effect keyed on `ids` then calls `report` after every render; the host's setState re-renders, which produces a new `sends`, a new `ids`, and another report: an endless render loop. Even without the loop, the panes lose the identity stability the docstring promises ("keeps its identity under a host that makes its asset set anew"). `PrefSchemaEditor` avoids it only because its `sendsSchema` is module-level.
- evidence: read (AssetEditor.tsx:144 forwards the host's `sends` prop unchanged)
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts
- size: function
- cause: caller-supplied callback used as a memo dependency
- confidence: likely

## A drag of loose nodes out of the unplaced list asks the preview about them as new nodes, with no paths
- where: packages/prefs-editor/src/PrefSchemaEditor/usePaletteDrop.ts:38 (onDrag), :44 (onDrop)
- scenario: a group the schema holds on no page is dragged from the unplaced list (`d.from` set) over the live preview. `outside.over(carried(d), [], d)` and `outside.target(carried(d), [], d)` always pass `[]` as the paths. So `previewTarget` skips its check that the destination isn't the dragged node or something under it, and `previewDrop` draws no `from` placeholders for a drag that will be committed as a move (`landing.move(d.from, …)`). `useTreeDragOut` does pass the ids for a move (`effect === 'move' ? ids : []`), so the two drag sources answer the same question two different ways.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/usePaletteDrop.ts
- size: line
- cause: `d.from` not forwarded as the held paths
- confidence: likely

## The paired row's label field drops a leading space as it is typed
- where: packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx:76 (PairEditor write)
- scenario: in an empty "Row label" field, type a space and then `x`. `write(partners, ' ')` sees `' '.trim() === ''`, leaves `label` out of the pair, and the field re-renders empty. The next key gives `'x'`, not `' x'`. The comment says the text is kept as typed until blur, and that holds only once some non-space text is in the field.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx
- size: function
- cause: emptiness check trims the in-progress text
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
