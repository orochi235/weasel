## useSelectedNodes pairs each target with the wrong node once any target fails to resolve
- where: packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts:15 (useSelectedNodes, `ownPaths`)
- scenario: `nodes` is `targets` mapped through `nodeAt` and then filtered of `undefined`, but `ownPaths` indexes it by the target's index (`nodes[i]`). With targets `['a', 'gone', 'b']` where `gone` names no node (a path from a step or a host that has not been run through `livePaths`), `nodes` is `[A, B]`; target `gone` is paired with `B` and calls `valuePathsAt(schema, 'gone', B)`, and target `b` finds `nodes[2]` undefined and contributes nothing. The condition editors' `exclude` list then misses `b`'s own paths, so a node can be given a `showIf` on its own value. It should map first and filter after (or pair by index before filtering).
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts
- size: line
- cause: index into a filtered list
- confidence: likely

## The pairing editor offers the leaf itself and fields already paired as partners
- where: packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx:79 (PairEditor)
- scenario: `options` is every field in `ctx.fields`, unfiltered. Choosing the edited leaf's own path in "Add field…" writes `pair: { with: '<own path>' }`, a leaf sharing its row with itself; choosing a field already listed writes `with: ['x', 'x']`, which draws that partner twice. The "Add a paired field" select should leave out the leaf's own path and those in `partners`, the way `aliasChoices` narrows an alias's targets.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx
- size: function
- cause: unfiltered choice list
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

<!-- done: 2 findings, files read: 36 -->
