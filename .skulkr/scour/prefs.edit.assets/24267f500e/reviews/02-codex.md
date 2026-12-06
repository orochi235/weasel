## Distinct action namespaces collapse into one catalog group
- where: packages/prefs/src/edit/actionCatalog.ts:34 (fileUnder)
- scenario: Register snap-grid.toggle and snapGrid.reset. Both prefixes produce the same tree key snapGrid, so the second action lands in the first namespace's group. The group has no shared key prefix to display, even though each action has a namespace that should determine where it is filed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sanitized key used as namespace identity
- confidence: sure

## Removing a bare action row disagrees with the dead-action check
- where: packages/prefs/src/edit/actionCatalog.ts:101 (dissolve)
- scenario: A catalog has a row firing align and the registered keys are align:left and align:right. deadActionPaths explicitly keeps the bare id live, but dissolving the row removes it because the exact key align is absent. The row should receive the same protection as other live rows.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/actionLeaves.ts
- size: function
- cause: inconsistent normalization of live keys
- confidence: sure

## Layouts resolve pointers into non-dialog assets
- where: packages/prefs/src/edit/assetSet.ts:102 (overOf)
- scenario: A layout still names a removed schema that the host replaced with a Bundles asset of the same id. overOf supplies that bundle tree as the pointer target and can resolve a matching leaf there, even though the layout now lacks its dialog. Edits to that tree also bypass dialog pointer maintenance in editAsset.
- evidence: read
- severity: low
- fix:
- size: line
- cause: target asset kind unchecked
- confidence: sure

## Bundle export drops changes that only reorder members
- where: packages/prefs/src/edit/bundleExport.ts:87 (bundleChanges)
- scenario: Move the second included bundle above the first within the same bundle. Both membership sets still contain the same ids, so the export emits no changes and omits the edited package entirely. The change cannot be applied from the document, even though includes are ordered and preset traversal uses that order.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ordered members reduced to membership sets
- confidence: sure

## An atom dependency disappears from the load preview after its last direct row is removed
- where: packages/prefs/src/edit/bundleChecks.ts:26 (holdersOf)
- scenario: A bundle includes atoms first and second, and first itself includes second. Remove the bundle's direct second row. The real preset still loads second through first, but second has no leaf left in the edited tree and reach omits it, its tools, and its actions.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleTree.ts, packages/prefs-editor/src/PrefSchemaEditor/BundlePreview.tsx, packages/prefs-editor/src/PrefSchemaEditor/useRowMarks.tsx
- size: design
- cause: atom metadata lives only on editable placements
- confidence: sure

## Renaming a bundle to a numbered form of its original key silently keeps the old id
- where: packages/prefs/src/edit/bundleTree.ts:43 (bundleIdOf)
- scenario: Rename a bundle with id edit from key edit to the free key edit2. bundleIdOf reads edit2 as an automatically allocated collision suffix, so bundleChanges emits no rename. Choosing edit2 explicitly should export that id.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/assetSetEdit.ts
- size: design
- cause: explicit rename indistinguishable from collision suffix
- confidence: sure

## Two bundles can acquire the same id across packages
- where: packages/prefs/src/edit/bundleTree.ts:156 (readBundles)
- scenario: Add a New bundle in each of two package sections. Each can use the same free local key bundle, which becomes the id for both. Export emits two creates for one global id, which describePresets rejects, and bundleLoads has only one holder slot for both.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useBundleView.tsx
- size: design
- cause: global ids derived from package-local keys
- confidence: sure

## Negation can show a path through an unconditionally false condition
- where: packages/prefs/src/edit/conditionFlow.ts:98 (prefConditionFlow)
- scenario: Draw { not: { any: [{ all: [] }, { path: 'enabled', is: true }] } }. The empty all gives the any an unconditional pass, so its negation always fails. Inside the diagram the empty branch makes no box or edge, while the other branch makes a box, so the not is shown as passable based on that test.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: negation inspects boxes and loses empty successful branches
- confidence: sure

## Aggregating an empty selection throws
- where: packages/prefs/src/edit/attrAggregate.ts:106 (aggregateAttributes)
- scenario: Call the public aggregateAttributes helper with an empty nodes array after clearing a selection. first is undefined and Object.entries(first[part]) throws instead of returning an empty form.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked first node
- confidence: sure

## A dangling bundle link resolves to an unrelated bundle with the same last key
- where: packages/prefs/src/edit/bundleTree.ts:145 (memberOf)
- scenario: Set a link's target to missing.edit while live.edit is an existing bundle. The full path lookup fails, but memberOf reports a link to id edit anyway. Bundle export and the load preview then show a valid inclusion of live.edit, even though the link names a missing target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unresolved path replaced by its final segment
- confidence: sure

## Moving a bundle out of its package silently exports its removal
- where: packages/prefs/src/edit/assetSetEdit.ts:77 (moveInAsset)
- scenario: In the Bundles editor, move a bundle group from a package to the tree root. A root drop of the group fits the generic depth and shape rules, and moveInAsset commits it. readBundles now treats the group as a package and ignores its member leaves, so the export removes the bundle even though the tree still shows it. The move should be rejected at the bundle hierarchy boundary.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/treeDropRules.ts, packages/prefs-editor/src/PrefSchemaEditor/useBundleView.tsx
- size: design
- cause: bundle assets use generic schema move rules
- confidence: sure

## A source refresh can erase a saved asset's redo history
- where: packages/prefs/src/edit/assetSetCodec.ts:89 (assetSetCodec.openDraft)
- scenario: Edit a dialog setting, undo back to the baseline, and close with the edit still available to redo. Before reopening, the host adds an unrelated setting. The saved current root carries to the new baseline, so openDraft returns null for that asset without checking the rebased redo step. The asset-set codec then throws away the draft even though redoing the user's edit on the new source would still change the dialog.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/draft.ts
- size: function
- cause: current value equality used to discard redoable draft
- confidence: sure

## Fold storage keys can collide across editors
- where: packages/prefs/src/edit/assetScope.ts:20 (scopedKey)
- scenario: A lone schema with draft key workspace:folds:dialog and an asset-set editor with draft key workspace and asset id dialog:folds both use workspace:folds:dialog:folds. Folding in one editor changes the other editor's saved view.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/folds.ts
- size: function
- cause: unescaped storage key concatenation
- confidence: sure

## Cycle diagnostics skip the atom inclusion that closes a loop
- where: packages/prefs/src/edit/bundleChecks.ts:87 (bundleProblems)
- scenario: An atom includes bundle draw. Drag the atom from Parts into draw, closing draw → atom → draw. The bundle row gets a cycle marker, but the atom row that introduced the cycle does not, even though the reachability map already shows the return path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cycle row check excludes atoms
- confidence: sure

## Files read

packages/prefs/src/edit/actionCatalog.ts
packages/prefs/src/edit/actionLeaves.ts
packages/prefs/src/edit/aliases.ts
packages/prefs/src/edit/assetExport.ts
packages/prefs/src/edit/assetScope.ts
packages/prefs/src/edit/assetSet.ts
packages/prefs/src/edit/assetSetChanges.ts
packages/prefs/src/edit/assetSetCodec.ts
packages/prefs/src/edit/assetSetEdit.ts
packages/prefs/src/edit/attrAggregate.ts
packages/prefs/src/edit/autoRows.ts
packages/prefs/src/edit/bundleChecks.ts
packages/prefs/src/edit/bundleExport.ts
packages/prefs/src/edit/bundleTree.ts
packages/prefs/src/edit/carry.ts
packages/prefs/src/edit/conditionFlow.ts

<!-- done: 14 findings, files read: 16 -->
