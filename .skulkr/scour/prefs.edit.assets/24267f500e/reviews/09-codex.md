## A rejected bundle move returns paths for a move that never happened
- where: packages/prefs/src/edit/assetSetEdit.ts:84 (moveInAsset)
- scenario: Move an action from inside its bundle into a package section. The tree move calculates a new path and editAsset rejects the resulting shape. The returned asset set still holds the action in its original bundle, but paths reports the destination as if the move succeeded.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/assetSetEdit.ts
- size: line
- cause: move metadata survives validation rejection
- confidence: sure

## Editing a nested object field discards the other fields of a lifted scalar
- where: packages/prefs/src/edit/attrAggregate.ts:47 (withObjectField)
- scenario: A custom object attribute has a nested object field whose fromScalar lifts a string to a paint and a width. Selecting nodes with different nested values exposes the nested fields through splitObject, which uses that lift. Editing the width from the Attributes pane starts the nested write from an empty object and drops the paint on each node that held a string.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/attrAggregate.ts
- size: function
- cause: nested scalar conversion applies only on read
- confidence: sure

## A bundle can take an id already owned by an atom
- where: packages/prefs/src/edit/bundleEdit.ts:17 (freeBundleKey)
- scenario: Rename an ordinary bundle to the id of an existing standalone atom with a plain key such as "selection". The rename accepts it, and holdersOf overwrites the atom's record with the bundle. A different bundle that includes the atom then previews the renamed bundle's contents in its place, without an id collision warning.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleEdit.ts, packages/prefs/src/edit/bundleChecks.ts
- size: function
- cause: id availability checks only bundle groups
- confidence: sure

## The same bundle member can be added twice without a corresponding export change
- where: packages/prefs/src/edit/bundleExport.ts:83 (bundleChanges)
- scenario: Drag the same action from Parts into the same bundle a second time. The tree and readBundles keep both rows, but the export deduplicates the bundle id for the action. With no other edits there is neither an include nor an affected bundle snapshot, so the export silently loses the edit.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleExport.ts
- size: design
- cause: change calculation treats member lists as sets
- confidence: sure

## Reordering a draft can lose a reordered node when the source removes it
- where: packages/prefs/src/edit/carry.ts:12 (carriedKeys)
- scenario: Reorder unchanged sibling settings A, B, C to C, A, B and save a draft. If the next source removes C, reopening recognizes the reader changed the order, but drops C because its contents are identical. The documented move-as-ownership rule says that the reader's moved node should survive.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/carry.ts
- size: design
- cause: ownership of a removed key ignores order changes
- confidence: likely

## A standalone action with a colon keeps a dead action row alive
- where: packages/prefs/src/edit/actionLeaves.ts:31 (liveActionsFor)
- scenario: The host registers the standalone immediate action "align:l" and unregisters "align". actionItems exposes "align:l" unchanged, and the editor passes that key to deadActionPaths. The liveness helper treats it as an align variant, so the dead align row is neither marked dead nor removable from the action catalog. The standalone colon id is exercised in packages/routing/src/menus/resolveMenu.test.ts.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/actionLeaves.ts, packages/prefs/src/edit/actionCatalog.ts, packages/prefs-editor/src/PrefSchemaEditor/editorActions.ts, packages/prefs-editor/src/PrefSchemaEditor/useRowMarks.tsx, packages/prefs-editor/src/PrefSchemaEditor/useActionCatalog.ts
- size: design
- cause: variant ownership inferred from a flattened key
- confidence: sure

## Distinct action namespaces sharing a display title are filed together
- where: packages/prefs/src/edit/actionCatalog.ts:40 (fileUnder)
- scenario: Register actions "doc:align" and "doc.save". Their first namespace segments carry different separators, but both display as Doc and normalize to the same tree key. The lookup notices the prefix mismatch and then accepts the group by its title anyway. keyTails cannot give the merged group a shared prefix and shows the full action keys under it.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/actionCatalog.ts
- size: function
- cause: title fallback bypasses namespace validation
- confidence: sure

## Moving the last duplicate-id bundle can make cycle badges describe the wrong bundle
- where: packages/prefs/src/edit/bundleChecks.ts:40 (holdersOf)
- scenario: Make a copy of a bundle, which can retain the same id under a numbered tree key, then have the copy include itself while the original has no includes. Both get cycle badges if the copy is last. Reorder them so the original is last and neither gets a cycle badge. The alias still points to the same copy, so the cycle should stay marked there.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleChecks.ts, packages/prefs/src/edit/bundleTree.ts
- size: design
- cause: path-specific include graph keyed by duplicate ids
- confidence: sure

## Bundles accepts setting leaves that export silently ignores
- where: packages/prefs/src/edit/bundleShape.ts:13 (bundleFitsAt)
- scenario: A caller uses addNode and editAsset with NO_MOVES to add a boolean preference to a bundle group. The shape guard accepts it at depth three, but memberOf reads only actions, tools, atoms and links, so the row has no preview or export effect. The Bundles shape guard promises to reject nodes where they cannot be read.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/bundleShape.ts
- size: line
- cause: member kind is unchecked at bundle depth
- confidence: sure

## A negated group can display an unreachable test as an alternative
- where: packages/prefs/src/edit/conditionFlow.ts:99 (prefConditionFlow)
- scenario: Draw not(any(all(any([]), grid), units)). The grid test has no incoming edge because its preceding empty any cannot pass. The negation then discards the opening edges to the actual branch starts. Inside the cluster, grid and units are both isolated boxes, so the viewer cannot tell that grid can never be tested while units still can.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/conditionFlow.ts
- size: function
- cause: negation drops entry topology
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

<!-- done: 10 findings, files read: 18 -->
