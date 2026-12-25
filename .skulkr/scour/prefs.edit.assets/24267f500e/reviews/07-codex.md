## Rejected bundle moves return paths for a move that never happened
- where: packages/prefs/src/edit/assetSetEdit.ts:84 (moveInAsset)
- scenario: Move p/inner to the Bundles root as in assetSetEdit.bundles.test.ts. The shape check returns the original asset set, but the result still reports inner at the root. A caller using the returned paths to rebase selection follows a nonexistent row. A rejected move should return the original paths.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: move result assembled before checking whether the edit was accepted
- confidence: sure

## A non-variant action with a colon makes an unregistered action look live
- where: packages/prefs/src/edit/actionLeaves.ts:31 (liveActionsFor)
- scenario: Supply an ordinary editor action keyed editor:save and leave a stale pref firing editor. The live set synthesizes editor from editor:save, so the stale pref is unmarked and dissolve refuses to remove it. A bare id should be inferred only from a registered variant.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/actionCatalog.ts, packages/prefs-editor/src/PrefSchemaEditor/editorActions.ts, packages/prefs-editor/src/PrefSchemaEditor/useActionCatalog.ts
- size: design
- cause: variant status inferred from punctuation alone
- confidence: sure

## Reusing a renamed bundle's ID can omit its original package from the export
- where: packages/prefs/src/edit/bundleExport.ts:125 (touched)
- scenario: Rename package p's bundle a to alpha, then create a new bundle a in package q. The rename records a as its source ID, but looking up a in the combined map returns q, leaving p and its edited bundle alpha out of the document. The export should include both packages.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edited IDs overwrite baseline IDs in the package lookup
- confidence: sure

## Renaming a bundle can take an atom's ID and change what existing atom rows load
- where: packages/prefs/src/edit/bundleEdit.ts:17 (freeBundleKey)
- scenario: Include an atom called resize in top and rename another bundle to resize. The atom is nested in top and has no sibling key to block the rename. The rename succeeds, and holdersOf overwrites the atom's actions, tools and includes with the new bundle's. The atom row still names the original atom and should continue to load its original parts.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleChecks.ts
- size: function
- cause: global ID check reserves bundles while the load graph shares IDs with atoms
- confidence: sure

## Action catalog filing merges distinct namespaces that have the same display title
- where: packages/prefs/src/edit/actionCatalog.ts:40 (fileUnder)
- scenario: File align.left and Align.right. The case-sensitive prefixes differ, but both have the display title Align. The title fallback bypasses the prefix check and merges the namespaces, leaving both rows to display their full key instead of their key tails under distinct namespaces.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the display-name fallback bypasses namespace matching
- confidence: sure

## Clearing an absent nested object field deletes its scalar parent
- where: packages/prefs/src/edit/attrAggregate.ts:47 (withObjectField)
- scenario: In a custom object attribute with a nested stroke object that supports fromScalar, select two nodes, one holding stroke as the scalar red and one holding stroke as an object with a width. Clear the mixed width field. Recursion treats the first node's scalar stroke as an empty object and deletes stroke, losing the red paint. Clearing width should preserve the paint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recursive field writes discard scalar parents without lifting them
- confidence: sure

## The bundle shape check accepts a bundle that the link editor refuses to recognize
- where: packages/prefs/src/edit/bundleShape.ts:11 (bundleFitsAt)
- scenario: Pass editAsset a package group with as set to section and a PrefSection containing an action at the second level. The shape check accepts the entire tree and readBundles exports that section as a bundle, but isBundleAt rejects the same section, so the editor cannot include it as a bundle. The shape check and readers should agree on the accepted bundle type.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/bundleTree.ts
- size: function
- cause: package validation tests presentation without checking path semantics
- confidence: sure

## A draft can reopen at the baseline after its last redo step was discarded
- where: packages/prefs/src/edit/assetSetCodec.ts:131 (assetSetCodec.openDraft)
- scenario: Rename a dialog setting with a layout pointer, undo the rename and save with one redo step. Update the dialog source to already use the new setting key while leaving the layout source unchanged. The dialog's redo collapses during carry and withoutParted discards the layout's half. The early baseline check sees the layout's pre-filter history, so the codec still returns a carried draft with baseline roots and empty history instead of dropping it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: draft retention tests per-asset history before reconciling the stacks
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
packages/prefs/src/edit/bundleEdit.ts
packages/prefs/src/edit/bundleExport.ts
packages/prefs/src/edit/bundleShape.ts
packages/prefs/src/edit/bundleTree.ts
packages/prefs/src/edit/carry.ts
packages/prefs/src/edit/conditionFlow.ts

<!-- done: 8 findings, files read: 18 -->
