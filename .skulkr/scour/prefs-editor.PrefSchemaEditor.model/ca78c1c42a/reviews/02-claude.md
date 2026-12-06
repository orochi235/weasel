## A key that follows the name renames itself again on every blur when its name's key is taken by a sibling
- where: packages/prefs-editor/src/PrefSchemaEditor/attributeKey.ts:34 (followedKeyFor)
- scenario: a node added since the baseline sits beside a sibling keyed `foo`; it is named "Foo", and leaving the name field (`followName`, AttributesPane.tsx:119, run on the name's blur) gives it `foo2`. Every later blur of the name field, with the name unchanged, runs `followedKeyFor` again: `keyFromName` gives `foo`, which differs from `foo2`, so it returns `uniqueKey(keysTakenAt(...), 'foo')`. That taken set includes the node's own key `foo2`, so it answers `foo3`, then `foo2` on the next blur, and so on. Each blur writes a rename step to the history and moves the stored key. It should return `null` when the node's current key is already what `uniqueKey` would give it, which means its own key must not count as taken.
- evidence: read (uniqueKey in packages/prefs/src/edit/schemaKeys.ts:33, keysTakenAt at :110 returns the host's children including the node itself)
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/attributeKey.ts
- size: line
- cause: own key counted as taken
- confidence: sure

## Changes and `ids` are rebuilt on every render when the host passes `sends` inline, which reports to the host on every render
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:81 (useAssetChanges)
- scenario: `useMemo` lists `sends` among its dependencies, and `sends` is the host's `AssetEditor` prop (AssetEditor.tsx:144). A host writing `sends={(a) => a.kind !== 'catalog'}` inline gives it a new identity each render. Every render then rebuilds the change list, along with `ids` as a new `Set`, so the effect calls `onChangedAssets` on every render. That contradicts the doc ("again whenever the set is another one"), and so does the loss of the identity the `same` check exists to keep. A host that stores the reported set in state (`onChangedAssets={setChanged}`) re-renders, gets new ids and is reported to again, so it loops without end. `sends` should be read through a latest ref, or `ids` kept while its contents are unchanged.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts
- size: function
- cause: unstable callback in memo deps
- confidence: likely

## `ownPaths` pairs each target with the wrong node once any target names no node
- where: packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts:15 (useSelectedNodes)
- scenario: `nodes` is `targets` mapped and then filtered to remove the missing ones, but `ownPaths` indexes it by the target's index. With targets `['gone', 'a']`, where `gone` no longer resolves, `nodes` is `[A]`. Index 0 pairs `gone` with A, which gives `valuePathsAt(schema, 'gone', A)`, and index 1 finds no node, so `a`'s own paths are dropped. The condition editors' `exclude` list then names the wrong paths: a node can be offered its own values as a condition. Each node should be paired with its target before filtering.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts
- size: function
- cause: index into filtered array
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
