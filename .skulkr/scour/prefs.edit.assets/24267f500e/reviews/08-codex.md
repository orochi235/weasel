## A rejected bundle move returns destination paths
- where: packages/prefs/src/edit/assetSetEdit.ts:84 (moveInAsset)
- scenario: Move a bundle part from its bundle to the document root. The generic move can construct the new tree, but editAsset rejects the invalid placement and returns the original asset set. The returned paths still point into the rejected tree and should describe the unchanged selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: move result ignores shape rejection
- confidence: sure

## A rename can give a bundle an existing atom's preset ID
- where: packages/prefs/src/edit/bundleEdit.ts:17 (freeBundleKey)
- scenario: A preset tree has an atom named snap and a bundle named edit. Rename edit to snap in another package. The key is accepted because the occupied IDs come only from readBundles. The resulting preset IDs conflict, and bundleChecks overwrites the atom holder with the bundle holder, so an atom inclusion can appear to load the renamed bundle.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleChecks.ts
- size: function
- cause: atom IDs omitted from global ID reservation
- confidence: sure

## Export loses a bundle's old package when the same ID is reused
- where: packages/prefs/src/edit/bundleExport.ts:125 (touched)
- scenario: In package p, rename bundle edit to editing. In package q, rename another bundle to edit. Both rename records carry their original IDs. The after mapping overwrites edit's old package with q, so the export can omit every bundle in p, including editing, despite changing p.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: before and after ownership share one ID map
- confidence: sure

## Export drops membership changes for a second copy inside a bundle
- where: packages/prefs/src/edit/bundleExport.ts:83 (bundleChanges)
- scenario: Copy an action row within its bundle, or drag the same action from Parts into that bundle again. readBundles exports both rows as members, but the change calculation deduplicates their holder ID. The second inclusion produces no change and can leave the entire export empty.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: membership diff discards occurrence counts
- confidence: sure

## Catalog filing merges a dotted namespace with a variant family
- where: packages/prefs/src/edit/actionCatalog.ts:40 (fileUnder)
- scenario: Register edit.undo and the left variant of an action with ID edit. Their prefixes are edit. and edit:, and the prefix check distinguishes them. The name fallback still puts both in the same Edit group. keyTails then finds no common prefix and both rows show their whole keys.
- evidence: read
- severity: low
- fix:
- size: function
- cause: display-name fallback bypasses namespace identity
- confidence: sure

## A plain action with a colon makes a dead shorter ID look live
- where: packages/prefs/src/edit/actionLeaves.ts:31 (liveActionsFor)
- scenario: A host replaces the plain action tools with the plain action tools:select. actionItems emits tools:select as the exact ID for the new non-variant action. An existing tools row no longer fires anything, but deadActionPaths leaves it unmarked and dissolve refuses to remove it because both infer a live tools owner.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/actionCatalog.ts, packages/prefs-editor/src/PrefSchemaEditor/editorActions.ts, packages/prefs-editor/src/PrefSchemaEditor/useRowMarks.tsx, packages/prefs-editor/src/PrefSchemaEditor/useActionCatalog.ts
- size: design
- cause: serialized action key loses variant ownership
- confidence: sure

## A negated condition loses a route that skips an optional test
- where: packages/prefs/src/edit/conditionFlow.ts:99 (prefConditionFlow)
- scenario: Draw the negation of an all whose first part is any of an empty all and test A, and whose second part is test B. The inner expression can pass through B alone. Drawing produces opening-to-B and A-to-B edges, then removes opening-to-B. Inside the negation the only depicted route now goes through both A and B.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: negation clusters discard explicit entry routes
- confidence: sure

## Bundle shape validation accepts leaves the exporter cannot read
- where: packages/prefs/src/edit/bundleShape.ts:13 (bundleFitsAt)
- scenario: A host uses editAsset to put a label row in a bundle, for example to annotate its tools. The depth check accepts every leaf kind at depth three. readBundles skips the label because memberOf recognizes only action, tool, atom, and bundle links. This contradicts the guard's promised rejection of unreadable placements.
- evidence: read
- severity: low
- fix:
- size: line
- cause: membership validation checks depth alone
- confidence: sure

## Copying a bundle can redirect cycle warnings to the wrong row
- where: packages/prefs/src/edit/bundleChecks.ts:40 (holdersOf)
- scenario: Copy a bundle within its package so the numbered tree key retains the original bundle ID. Add a link from just one copy to itself. Both rows already get a duplicate-ID warning, but the last copy overwrites the first in holdersOf. A cycle in the first can disappear, or a cycle in the last can mark both rows.
- evidence: read
- severity: low
- fix:
- size: design
- cause: graph nodes keyed only by editable bundle ID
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

<!-- done: 9 findings, files read: 18 -->
