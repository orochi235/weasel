## useSelectedNodes pairs each target with the wrong node once any target names no node
- where: packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts:13 (useSelectedNodes, ownPaths)
- scenario: `nodes` is `targets` mapped to nodes and then filtered of `undefined`, so its indices no longer line up with `targets`. `ownPaths` then indexes `nodes[i]` by the target's index. With targets `['gone', 'a', 'b']` where `gone` no longer resolves (a stale selection for a render, or a lead that was just removed), `valuePathsAt(schema, 'gone', nodeOf('a'))` and `valuePathsAt(schema, 'a', nodeOf('b'))` run, and `b` is dropped. The result is that the own-paths list a condition editor excludes is wrong. Each target should be paired with its own node: map first, filter after.
- evidence: read
- severity: low
- size: line
- cause: index taken after filter
- confidence: sure

## The unplaced tree badges a leaf by `kind` where the structure tree badges it by `type ?? kind`
- where: packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx:22 (toRows)
- scenario: a waiting `field` (or other typed) leaf with `type: 'Vec2'` shows a "field" badge in the Unplaced list, while once placed `toTreeNodes` (structureRows.tsx:64) shows "Vec2" for the same node. The question of what a leaf's kind badge reads gets two answers in two places. Both trees should use one helper.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx, packages/prefs-editor/src/PrefSchemaEditor/structureRows.tsx
- size: line
- cause: duplicated badge decision
- confidence: sure

## An inline `sends` makes useAssetChanges report changed ids on every render
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:68 (useAssetChanges)
- scenario: `sends` is a host prop passed straight through from `AssetEditor` (AssetEditor.tsx:144), and it sits in the `useMemo` deps. A host writing `sends={(a) => a.kind !== 'catalog'}` gets a new function every render. The memo then rebuilds, which gives `ids` a new `Set` identity, and the effect calls `onChangedAssets` on every render of the editor. The doc says this call happens only "whenever the set is another one". It also defeats the `same` guard this hook exists for, because every pane is handed a fresh `changes` object. Fix: read `sends` through `useLatest`, or key the `ids` set by content.
- evidence: read
- severity: low
- size: function
- cause: unstable callback in memo deps
- confidence: likely

## A value the host replaces clears the history but leaves the old draft in storage
- where: packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:73 (useDocument, the value effect)
- scenario: the editor has edits saved as a draft under `draftKey`. The host then hands in a different `value` (it loads another document, or reverts to `base`). The effect sets `emitted` to the new value and calls `history.clear()`, but never calls `keep()`. So the draft still holds the earlier edited value with stacks that were just discarded, and `draftSavedAt` still reports it. The next mount opens that stale draft and hands it to `onChange` over the host's value. The draft should follow the new value: drop it at `base`, re-save it otherwise.
- evidence: read
- severity: medium
- size: line
- cause: external value path skips keep()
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

<!-- done: 4 findings, files read: 36 -->
