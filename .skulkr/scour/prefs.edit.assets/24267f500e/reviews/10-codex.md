## Action catalog merges dot and colon namespaces with the same title
- where: packages/prefs/src/edit/actionCatalog.ts:40 (fileUnder)
- scenario: File edit.undo and edit:repeat. Both use the Edit title. The title fallback reuses the first group even though its prefix ends in a different separator, leaving the actions in one group with no shared key prefix.
- evidence: read
- severity: medium
- size: line
- cause: title match bypasses namespace check
- confidence: sure

## A rejected bundle move reports the destination as if it succeeded
- where: packages/prefs/src/edit/assetSetEdit.ts:84 (moveInAsset)
- scenario: Move an action row from a bundle into another package section. The generic tree move computes its new path, but editAsset rejects the leaf at package level. The returned set still has the original row while paths points to the nonexistent destination.
- evidence: read
- severity: medium
- size: function
- cause: move metadata survives edit rejection
- confidence: sure

## Bundle rename can take the ID of an existing atom
- where: packages/prefs/src/edit/bundleEdit.ts:17 (freeBundleKey)
- scenario: Rename a bundle to the identifier of an atom, such as snap, in another package. The key is accepted because only editable bundles reserve IDs. holdersOf then overwrites the atom with the bundle and existing atom includes are analyzed as loading the renamed bundle.
- evidence: read
- severity: medium
- size: function
- cause: atom IDs omitted from the global reservation
- confidence: sure

## Renaming away from an ID and reusing it omits one package from the export
- where: packages/prefs/src/edit/bundleExport.ts:125 (touched)
- scenario: Rename package A's edit bundle to editing, then rename package B's tools bundle to edit. The rename from edit looks up its package in the merged map, which now returns B. Both changes touch B according to that map, so the exported snapshots omit A and its renamed editing bundle.
- evidence: read
- severity: medium
- size: function
- cause: baseline and edited IDs share one package lookup
- confidence: sure

## Reusing a removed bundle ID hides the replacement's memberships
- where: packages/prefs/src/edit/bundleExport.ts:89 (bundleChanges)
- scenario: Delete a bundle and move or rename a different existing bundle into its old ID. If the two had different actions, the old bundle's memberships and the survivor's old memberships are attributed to one ID before diffing. The export also schedules a final remove of the reused ID after the rename, so the changes cannot be applied in order to get the edited tree.
- evidence: read
- severity: medium
- size: design
- cause: membership and removal bookkeeping conflates IDs across identities
- confidence: sure

## A nested field write discards sibling fields from a scalar object shorthand
- where: packages/prefs/src/edit/attrAggregate.ts:74 (setObjectField)
- scenario: Multi-edit a custom object attribute whose inner object has a fromScalar shorthand that expands to two fields. splitObject can display mixed values inside the shorthand because it lifts the inner object recursively. Editing one inner field lifts only the outer object and replaces the inner scalar with an object holding just the edited field, losing the other field from the shorthand.
- evidence: read
- severity: medium
- size: function
- cause: writer lifts shorthand only at the top attribute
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

<!-- done: 6 findings, files read: 18 -->
