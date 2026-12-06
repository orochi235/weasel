## Distinct action namespaces can be filed into the same catalog group
- where: packages/prefs/src/edit/actionCatalog.ts:34 (fileUnder)
- scenario: Register actions `my-tool.open` and `myTool.close`. Both namespace segments normalize to `myTool`, so the second action goes in the first namespace's group. Neither gets the separate group promised by filing actions by their key paths.
- evidence: read
- severity: medium
- size: function
- cause: normalized group key treated as namespace identity
- confidence: sure

## Dissolving the catalog can delete a live bare parametric action
- where: packages/prefs/src/edit/actionCatalog.ts:101 (dissolve)
- scenario: A catalog row fires `align` and the host offers `align:left` and `align:right`. The dead-action check treats the row as live. Selecting and removing the row deletes it because dissolve checks only exact variant keys.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/actionLeaves.ts
- size: function
- cause: inconsistent bare-action liveness rules
- confidence: sure

## Moving a bundle into another bundle silently drops it from export
- where: packages/prefs/src/edit/bundleTree.ts:149 (readBundles)
- scenario: Move `pkg/a` inside `pkg/b` using the bundle editor's generic group move. The tree retains `pkg/b/a` and its members, but extraction only reads groups at depth two and direct member leaves, so export reports a removal of A instead of rejecting the placement or representing its contents.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useBundleView.tsx
- size: design
- cause: generic group nesting exceeds the bundle tree grammar
- confidence: sure

## A bundle can be renamed to a preset ID already used in another package
- where: packages/prefs/src/edit/bundleTree.ts:39 (bundleIdOf)
- scenario: With bundle `one/a` and bundle `two/b`, rename the second tree key to `a`. Sibling validation allows the edit and both groups now export as preset ID `a`. Preview overwrites one holder in its ID map and a canvas loading both resulting presets rejects the duplicate ID.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleChecks.ts, packages/prefs-editor/src/PrefSchemaEditor/useBundleView.tsx
- size: design
- cause: bundle IDs are global but key collision checks are local
- confidence: sure

## A bundle link through an atom misses its cycle marker
- where: packages/prefs/src/edit/bundleChecks.ts:87 (bundleProblems)
- scenario: Bundle A includes atom B, and atom B includes A. The graph includes both edges and marks A as cyclic, but A's row for B receives no marker even though its include closes the same loop.
- evidence: read
- severity: low
- size: line
- cause: cycle marking skips atom includes
- confidence: sure

## An atom row hides duplicate registrations made by its nested presets
- where: packages/prefs/src/edit/bundleChecks.ts:111 (bundleProblems)
- scenario: Bundle A registers action X and includes atom B, which includes atom C that also registers X. The duplicate check finds the clash and marks A's X row, but neither atom gets a marker in A's tree, since B's row checks only B's direct names and C sits outside A. The row through which the duplicate action is loaded should identify the clash.
- evidence: read
- severity: low
- size: function
- cause: atom annotations look at direct names only
- confidence: likely

## Reordering bundle members produces an empty export
- where: packages/prefs/src/edit/bundleExport.ts:84 (bundleChanges)
- scenario: Reorder the includes of a bundle from A then B to B then A. The tree reflects the new order, but comparing membership as sets produces no changes, so the output omits every bundle, including the edited one. Feature resolution preserves include order for ties.
- evidence: read
- severity: medium
- size: design
- cause: membership diff discards order
- confidence: sure

## Reusing a renamed bundle's old ID makes export misidentify the original
- where: packages/prefs/src/edit/bundleExport.ts:56 (bundleChanges)
- scenario: Rename bundle `pkg/a` to `pkg/b`, then create a fresh bundle with key `a` in the same package. Path pairing matches the old A to the fresh A even when origins identify B as the original. Export describes B as newly created and edits the old A in place, which can lose preset source attached to the original bundle.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaExport.ts
- size: function
- cause: same-path pairing overrides tracked origins
- confidence: sure

## A draft can lose redo when the host changes an unrelated source field
- where: packages/prefs/src/edit/assetSetCodec.ts:89 (openDraft)
- scenario: Rename a setting, undo to the baseline, and save with the rename available to redo. The host then adds an unrelated setting to the same asset. The per-asset opener sees the carried current root equal the new source and drops the entry before unpacking its redo stack. The asset-set opener treats it as a baseline-only draft and deletes the stored record.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/draft.ts
- size: function
- cause: baseline comparison precedes history recovery
- confidence: sure

## Empty attribute selections throw
- where: packages/prefs/src/edit/attrAggregate.ts:106 (aggregateAttributes)
- scenario: A consumer passes its current selected nodes after clearing the selection. The exported function accepts an empty array, then indexes the missing first schema and throws instead of returning an empty attribute aggregate.
- evidence: read
- severity: low
- size: function
- cause: unchecked first schema
- confidence: sure

## Renaming a bundle to its key plus a number leaves the exported ID unchanged
- where: packages/prefs/src/edit/bundleTree.ts:39 (bundleIdOf)
- scenario: A bundle with ID and tree key `base` has no siblings with a conflicting key. Rename it to `base2`. The row moves to the new key, but extraction still exports ID `base`, so the rename disappears from the export.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/assetSetEdit.ts
- size: design
- cause: numeric suffix conflates an explicit rename with automatic disambiguation
- confidence: sure

## A broken bundle link resolves to an unrelated bundle with the same final key
- where: packages/prefs/src/edit/bundleTree.ts:145 (memberOf)
- scenario: Set a bundle link's target to `oldPackage.base` when only `otherPackage.base` exists. The lookup of the full path fails, but the fallback exports member ID `base` and preview follows that other bundle. The whole target path should determine which bundle the link includes.
- evidence: read
- severity: medium
- size: function
- cause: unresolved links reuse their final path component as an ID
- confidence: sure

## Renaming a bundle breaks preview paths that reach it through an atom
- where: packages/prefs/src/edit/bundleChecks.ts:26 (holdersOf)
- scenario: Bundle A includes atom B, which includes bundle C with an action. Rename C's key and exported ID to D. Alias links follow the rename, but the atom's raw include still names C, so A's preview silently loses D and its action.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleTree.ts, packages/prefs/src/edit/assetSetEdit.ts
- size: design
- cause: atom references store original IDs outside the link rebasing path
- confidence: sure

## A negated condition can lose an unconditional passing branch
- where: packages/prefs/src/edit/conditionFlow.ts:95 (prefConditionFlow)
- scenario: Draw `{ not: { any: [{ all: [] }, { path: 'grid', is: true }] } }`. The empty all always passes, so the outer condition is always false. Inside the negation the empty entry list makes the unconditional branch vanish, and the resulting diagram only negates the grid test.
- evidence: read
- severity: medium
- size: function
- cause: an unconditional route inside a negation has no representation
- confidence: sure

## Reordering JSON keys containing NUL can be lost during a draft merge
- where: packages/prefs/src/edit/carry.ts:13 (carriedKeys)
- scenario: A map default has keys `a` and `a\u0000a` in that order. The reader reverses them while the host changes a map value. Joining either key order with a NUL yields the same string, so the merge preserves the source order and loses the reader's edit.
- evidence: read
- severity: low
- size: line
- cause: ambiguous separator used to compare key sequences
- confidence: sure

## A layout can preview an asset that cannot act as its source dialog
- where: packages/prefs/src/edit/assetSet.ts:102 (overOf)
- scenario: A host removes a layout's source schema and reuses its ID for an actions asset with a matching key. The layout draws that action through its pointer, even though the source dialog is missing. Edits to the actions asset also skip layout pointer maintenance because it has the wrong kind.
- evidence: read
- severity: low
- size: line
- cause: layout targets are resolved by ID without checking asset kind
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

<!-- done: 16 findings, files read: 16 -->
