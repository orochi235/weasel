## useAssetChanges recomputes and re-reports on every render when the host's `sends` is an inline function
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:65 (useAssetChanges)
- scenario: a host renders `<AssetEditor sends={(a) => a.kind !== 'catalog'} onChangedAssets={setChanged} …/>`. `sends` is a new function each render, so the `useMemo` keyed on `[base, current, origins, sends]` reruns `assetSetChanges` (a full diff of every asset) every render and builds a new `ids` Set. The `[ids]` effect then calls `onChangedAssets` after every render. A host that stores the Set in state re-renders, makes a new `sends`, gets a new `ids`, and loops forever. What should happen: `report` fires only when the set of changed ids changes, as the docstring promises ("again whenever the set is another one"), and `same` already shields `assetSet` from this same host habit.
- evidence: read (AssetEditor.tsx:144 passes the host's `sends` prop straight through)
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts
- size: function
- cause: unstable callback in memo deps; ids compared by identity
- confidence: likely

## A drag of a loose node out of the unplaced list tells the preview it sits nowhere, unlike a tree drag
- where: packages/prefs-editor/src/PrefSchemaEditor/usePaletteDrop.ts:40 (onDrag), :46 (onDrop)
- scenario: a node the schema holds on no page is dragged from the unplaced list (`d.from` set) over the live preview. `outside.over(carried(d), [], d)` and `outside.target(carried(d), [], d)` pass no paths. That has two effects. `previewDrop` gets `from: []`, so the form draws no placeholder where the node sits. `previewTarget` also skips its `paths.some(dest === p || isUnder(dest, p))` guard, so a loose group the preview draws among the root's own rows can be aimed into its own child. The same move started from the structure tree passes its ids (useTreeDragOut.ts:44, `effect === 'move' ? ids : []`), so one decision is answered two ways. What should happen: pass `d.from ?? []` as the paths.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/usePaletteDrop.ts
- size: line
- cause: held paths not forwarded
- confidence: likely

## The unplaced list's kind badge ignores a leaf's `type`, where the structure tree shows it
- where: packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx:22 (toRows)
- scenario: a waiting `field` leaf (or any leaf with `type`) shows `field` on its badge in the unplaced list. Once placed, structureRows.tsx:66 shows `type ?? kind`, which is the type's name. Likewise, an `actions` leaf is drawn as a plain leaf in the unplaced list but as a grouping with a count in the structure tree. The badge rule is answered two ways in two places. It should share one helper.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx, packages/prefs-editor/src/PrefSchemaEditor/structureRows.tsx
- size: line
- cause: duplicated badge rule
- confidence: sure

## useSelectedNodes pairs targets with nodes by index after filtering out missing nodes
- where: packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts:15 (useSelectedNodes)
- scenario: `nodes` drops every target with no node, but `ownPaths` indexes `nodes[i]` by the target's index. With targets `['gone', 'a', 'b']`, where `gone` no longer resolves (the selection lags a removal for one render), `valuePathsAt(schema, 'a', nodeOfB)` runs, and `b`'s value paths are never collected. The exclude list for the condition editor is then wrong. What should happen: index the unfiltered lookup, or zip before filtering.
- evidence: read
- severity: low
- size: line
- cause: index misalignment after filter
- confidence: likely

## Adding a node under a lead in a folded branch opens only the parent, leaving the new row hidden
- where: packages/prefs-editor/src/PrefSchemaEditor/useNodeAdder.ts:52 (add)
- scenario: the lead is a group whose ancestors are folded, for example one selected from the live preview, where a press selects without revealing. Add pref opens `parent` only, so the new node is selected but not drawn in the structure tree. A palette drop of the same node opens every ancestor (usePaletteDrop.ts:56, `ancestorsOf(path)`). What should happen: open the ancestors of the new path, as the palette drop does.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/useNodeAdder.ts
- size: line
- cause: only immediate parent expanded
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

<!-- done: 5 findings, files read: 36 -->
