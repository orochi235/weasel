## Adding a populated section can introduce duplicate value paths
- where: packages/prefs/src/edit/schemaEdit.ts:23 (addNode)
- scenario: Add a section called "Advanced" containing a value leaf keyed `size` to a section root that already has a `size` leaf. The outer section key passes validation and both leaves then bind to the same value. Insertion should validate the incoming member keys against the destination scope.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaKeys.ts
- size: function
- cause: validation checks only the inserted node's outer key
- confidence: sure

## Copying a section can give its new heading the same key as a newly copied leaf
- where: packages/prefs/src/edit/schemaCopy.ts:104 (copyNodes)
- scenario: In a section root, let the destination already contain a section keyed `sizeAlias`, and copy into it a section containing the value leaf `size` followed by a section keyed `sizeAlias` from elsewhere. The copied leaf gets `sizeAlias2`, then the second copied heading also gets `sizeAlias2`. The panel's mark key is now ambiguous. The second key allocation should see the first copy's descendant keys.
- evidence: read
- severity: low
- fix:
- size: function
- cause: newly generated descendant leaf keys are absent from the heading allocator
- confidence: sure

## Moving or copying a populated section can silently overwrite one of its members
- where: packages/prefs/src/edit/schemaEdit.ts:156 (shiftNodes)
- scenario: Move or copy a section with leaf `size` and sibling subsection `size2` from one object to another object that already holds a leaf `size`. The incoming leaf takes `size2`, and rebuilding the incoming member map with two entries for that key drops one member. Both operations should keep the two members with distinct keys.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaKeys.ts, packages/prefs/src/edit/schemaCopy.ts
- size: function
- cause: key allocation ignores subsection keys inside the moved branch
- confidence: sure

## A pending lone-schema submission fails to reconcile after a catalog is introduced
- where: packages/prefs/src/edit/oneAsset.ts:59 (oneAssetCodec)
- scenario: Submit an edit without a catalog, then reopen the editor with a catalog and a baseline that includes the submitted edit and a newer source change. The saved submission is a lone packed schema, but reconciliation tries to look up a `schema` asset inside it. The submitted schema stays as a local edit and can mask the newer source change. Reconciliation should read the format the submission was saved in.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the current baseline selects the decoder for an older submission
- confidence: sure

## The schema editor accepts the reserved preferences version key
- where: packages/prefs/src/edit/schemaKeys.ts:77 (keyProblem)
- scenario: Add or rename a root preference to `$version` in a preferences group. The editor accepts the key, but the preferences runtime's `prefLeaves` throws when opening that schema because it reserves `$version` for the stored version record. The editor should reject that key in the same scope.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaEdit.ts, packages/prefs-editor/src/PrefSchemaEditor/AddNodeDialog.tsx, packages/prefs-editor/src/PrefSchemaEditor/attributeKey.ts
- size: function
- cause: editor key validation omits the runtime's root reservation
- confidence: sure

## Renaming a leaf can miss a collision when another key uses the same leaf object
- where: packages/prefs/src/edit/schemaKeys.ts:86 (keyProblem)
- scenario: Put the same reusable number leaf object at `width` and `height` in a section schema. Rename `width` to `height.min`. The check skips `height` because both keys reference the same object, leaving a scalar and a nested value competing for `height`. The exemption must identify the edited slot.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaEdit.ts, packages/prefs-editor/src/PrefSchemaEditor/attributeKey.ts
- size: function
- cause: object identity substitutes for the edited key
- confidence: sure

## Export omits a required default from clearable enum literals
- where: packages/prefs/src/edit/schemaExport.ts:90 (printNode)
- scenario: Export a clearable enum with `default: undefined` and paste it into a typed `PrefGroup`. The printer drops `default`, so the required `PrefEnum` field is missing and the pasted schema fails type checking. Alias and action leaves also declare a required undefined default.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the printer drops undefined for required and optional fields alike
- confidence: sure

## Name matching can claim a move already assigned to another node by its origin
- where: packages/prefs/src/edit/schemaExport.ts:184 (pairNodes)
- scenario: The baseline has number leaves `a` and `b` both labeled "Size", in that order. Delete `a` and rename `b` to `c`, supplying the tracked origin `b` for `c`. The diff reports `a → c` and removal of `b`. It should report removal of `a` and `b → c`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a per-node heuristic can consume a destination before explicit origin matching reaches it
- confidence: sure

## Moving or copying an object field into a preferences group can produce an unreadable schema
- where: packages/prefs/src/edit/schemaEdit.ts:155 (shiftNodes)
- scenario: Move an object field keyed `stroke.width` into a preferences group. The move keeps the dotted field key, and the preferences runtime throws because group keys must be single path segments. Copying the same field has the same failure. Both operations should reject the drop or produce a valid destination key.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaCopy.ts, packages/prefs/src/edit/schemaKeys.ts
- size: function
- cause: key allocation ignores whether the destination allows dotted keys
- confidence: sure

## A slash in an authored schema key makes two different rows share one editor address
- where: packages/prefs/src/edit/schemaTree.ts:113 (joinPath)
- scenario: Open a preferences schema with a root leaf keyed `file/open` and a group `file` containing a leaf keyed `open`. The runtime accepts both keys, but the editor gives both rows the address `file/open`. Looking up or editing the root leaf by its row address targets the nested leaf, and diff flattening keeps only one row. Tree addresses need to distinguish literal slashes from separators.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/schemaExport.ts
- size: design
- cause: raw schema keys are joined with an unescaped separator
- confidence: sure

## Deleting or renaming a valueless row can break references to a separate dotted value
- where: packages/prefs/src/edit/valuePaths.ts:28 (valuePathsAt)
- scenario: A section root has a label keyed `data`, a value leaf keyed `data.width`, and an alias to `data.width`. Removing the label also removes that alias. Renaming the label instead can rebase the alias to `newLabel.width`. Both edits should leave the alias pointing to the surviving value. Exact references to an alias may still follow edits to that alias.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaEdit.ts
- size: design
- cause: every row address is treated as the root of a value subtree
- confidence: sure

## Moving an enum leaves the preferences scoped to it pointing at its old key
- where: packages/prefs/src/edit/valuePaths.ts:108 (rebasedLeaf)
- scenario: A size preference declares `scopes: [{ selector: 'mode' }]` against a plain enum named `mode`. Rename the enum to `theme`. The size still declares `mode` and any scoped default still names it via `$by`. The declaration and its scoped defaults should follow the renamed selector so the split value can still use the live enum.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: schema path rebasing omits scope selectors and their scope values
- confidence: sure

## Draft migration renames ordinary user data stored under a unit key
- where: packages/prefs/src/edit/upgrade.ts:12 (upgradeStored)
- scenario: Save a schema with a leaf carrying `meta: { unit: { precision: 3 } }` as consumer data, then reopen it. The migration changes the metadata key to `places`, even in a newly saved draft. Only legacy numeric unit declarations should be upgraded.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/draft.ts, packages/prefs/src/edit/sent.ts
- size: function
- cause: migration matches every unit key without checking its schema context
- confidence: sure

## Removing the catalog hides a draft that still contains schema edits
- where: packages/prefs/src/edit/oneAsset.ts:47 (oneAssetCodec)
- scenario: Save an edit to the schema while the host supplies an action catalog. Reopen with the same draft key after the host removes the catalog. The codec skips the assets reader, and the lone-schema reader rejects the assets envelope. The surviving schema's draft should still open.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the current catalog controls whether a persisted assets envelope is read
- confidence: sure

## Files read

packages/prefs/src/edit/oneAsset.ts
packages/prefs/src/edit/registeredActionAttrs.ts
packages/prefs/src/edit/schemaCodec.ts
packages/prefs/src/edit/schemaCopy.ts
packages/prefs/src/edit/schemaEdit.ts
packages/prefs/src/edit/schemaExport.ts
packages/prefs/src/edit/schemaKeys.ts
packages/prefs/src/edit/schemaTree.ts
packages/prefs/src/edit/sent.ts
packages/prefs/src/edit/settingAliases.ts
packages/prefs/src/edit/swaps.ts
packages/prefs/src/edit/types.ts
packages/prefs/src/edit/unplaced.ts
packages/prefs/src/edit/upgrade.ts
packages/prefs/src/edit/valuePaths.ts

<!-- done: 14 findings, files read: 15 -->
