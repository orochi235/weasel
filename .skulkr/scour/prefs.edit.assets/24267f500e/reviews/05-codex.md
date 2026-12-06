## A carried asset that becomes clean discards its edits but keeps stale undo steps for the other assets
- where: packages/prefs/src/edit/assetSetCodec.ts:103 (assetSetCodec.openDraft)
- scenario: Rename a dialog setting so a layout alias follows, save, and reopen after the host has adopted just the dialog rename. The dialog's draft opens as null and is treated as a dialog that stood at baseline for every step. Undoing the retained step restores the old alias path while leaving the renamed dialog in place. The restored history should preserve the relationship between the roots or discard the incompatible step.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/draft.ts
- size: function
- cause: carried-away entries are treated as absent entries when zipping history
- confidence: sure

## Layout target lookup accepts assets that cannot be its dialog
- where: packages/prefs/src/edit/assetSet.ts:102 (overOf)
- scenario: Reuse a removed dialog's ID for a different asset such as an action catalog while a layout still points at that ID. The layout resolves aliases against the new asset rather than behaving as if the dialog were absent. Editing that target also does not rebase the layout because editAsset only propagates schema edits.
- evidence: read
- severity: medium
- size: line
- cause: target lookup skips the asset kind check
- confidence: sure

## Distinct action namespaces collapse into one catalog group
- where: packages/prefs/src/edit/actionCatalog.ts:34 (fileUnder)
- scenario: Register `foo-bar.open` and `fooBar.close`. Both prefixes produce the tree key `fooBar`, so the second action goes into the first prefix's group and the group loses its shared key caption. Each action should be filed under the group for its own prefix.
- evidence: read
- severity: low
- size: function
- cause: sanitized keys serve as namespace identity
- confidence: sure

## A bundle key rename to a numeric suffix silently leaves its ID unchanged
- where: packages/prefs/src/edit/bundleTree.ts:43 (bundleIdOf)
- scenario: Use the attribute pane to rename the key of bundle `draw` from `draw` to the unused key `draw2`. The editor accepts the key and retargets links, but the bundle still reads and exports as `draw` and no ID rename is emitted. A manually chosen suffix should rename the bundle just as any other manually chosen key would.
- evidence: read
- severity: medium
- size: design
- cause: generated disambiguators and user renames share the same heuristic
- confidence: sure

## Bundle cycle warnings omit the atom row that closes the cycle
- where: packages/prefs/src/edit/bundleChecks.ts:87 (bundleProblems)
- scenario: A bundle A includes atom B, and B's immutable preset includes A. A receives a cycle warning, but the atom row inside A receives none, even though deleting that inclusion breaks the loop. Both kinds of inclusion rows should be marked when they close a cycle.
- evidence: read
- severity: low
- size: line
- cause: cycle row checks only visit bundle links
- confidence: sure

## Clashes inside nested atoms leave the including atom row unmarked
- where: packages/prefs/src/edit/bundleChecks.ts:111 (bundleProblems)
- scenario: Bundle A registers action X and includes atom B. B includes atom C, which also registers X. The preview traverses B to C and the clash checker marks A's X row, but A's B row has no warning because it only checks names directly owned by B. The including atom row should expose the clash in its loaded contents.
- evidence: read
- severity: medium
- size: function
- cause: atom row attribution does not walk includes
- confidence: sure

## Bundle export drops an edit that only reorders includes
- where: packages/prefs/src/edit/bundleExport.ts:86 (bundleChanges)
- scenario: In a bundle that includes A then B, drag B ahead of A and export. Membership is identical, so there are no changes and the package's edited bundles are omitted. Loading a preset visits its includes in their given order, so the export should preserve this edit.
- evidence: read
- severity: medium
- size: design
- cause: export diffs membership as unordered sets
- confidence: sure

## A bundle with a changed key and label can export as a deletion and creation
- where: packages/prefs/src/edit/bundleExport.ts:52 (bundleChanges)
- scenario: Call the public exporter without the optional origin callback after changing both the key and label of an existing bundle. The group still carries its original `bundle` field, but the path and label matcher cannot pair it. The export creates and removes bundles and changes their memberships instead of recording the existing bundle's rename.
- evidence: read
- severity: medium
- size: function
- cause: bundle pairing ignores the retained original ID
- confidence: sure

## Bundles in different packages can acquire the same global preset ID
- where: packages/prefs/src/edit/bundleTree.ts:156 (readBundles)
- scenario: Add a bundle with the default key `bundle` under each of two package sections. The tree's sibling key checks allow it, but both export with the ID `bundle`, and the load preview's ID map keeps only the second. Runtime preset resolution rejects two different presets with the same ID. The editor needs to preserve or validate global bundle identity.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleChecks.ts, packages/prefs-editor/src/PrefSchemaEditor/useBundleView.tsx
- size: design
- cause: tree keys are package-local while preset identity is global
- confidence: sure

## Renaming a bundle breaks incoming includes from atoms
- where: packages/prefs/src/edit/bundleTree.ts:58 (atomNode)
- scenario: Parent includes atom A, which includes bundle B. Rename B's group key. Tree aliases follow group renames, but A's stored `includes` still names B's old ID. Parent's load preview then omits B and its actions even though the original preset relationship should survive the ID rename.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleChecks.ts, packages/prefs/src/edit/assetSetEdit.ts
- size: design
- cause: atom includes store raw IDs outside the tree's link rebasing
- confidence: sure

## A negated condition loses an empty success branch when drawn as a cluster
- where: packages/prefs/src/edit/conditionFlow.ts:95 (prefConditionFlow)
- scenario: Draw `{not:{any:[{all:[]},{path:'grid',is:true}]}}`. The inner empty conjunction always succeeds, so the condition never holds. The cluster contains just the grid test and connects through to the end, producing the same diagram as negating an any with only the grid test. The unconditional branch must remain visible or make the negation a dead end.
- evidence: read
- severity: medium
- size: function
- cause: drawing the inside with no entry loses zero-box paths
- confidence: sure

## Aggregating an empty selection throws
- where: packages/prefs/src/edit/attrAggregate.ts:106 (aggregateAttributes)
- scenario: A consumer of the public edit API passes the result of filtering selected nodes after the last matching node is removed. The empty array is accepted by the signature, but reading `first.shared` throws before any form can be returned. There should be no editable attributes for an empty selection.
- evidence: read
- severity: low
- size: function
- cause: the first definition is assumed to exist
- confidence: sure

## The Bundles tree accepts action and tool drops that disappear from the export
- where: packages/prefs/src/edit/bundleTree.ts:151 (readBundles)
- scenario: Drag a tool from Parts directly into a package section. The Bundles tree uses the generic pageless drop rules, so the leaf lands and remains visible. The export only reads members one level deeper and silently ignores the dropped tool. The editor should reject a drop that cannot appear in a bundle.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useBundleView.tsx, packages/prefs-editor/src/PrefSchemaEditor/treeDropRules.ts
- size: design
- cause: generic drop rules allow placements outside the bundle model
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

<!-- done: 13 findings, files read: 16 -->
