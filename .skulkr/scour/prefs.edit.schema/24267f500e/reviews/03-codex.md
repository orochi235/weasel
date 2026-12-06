## Adding a populated section bypasses validation of its flattened keys
- where: packages/prefs/src/edit/schemaEdit.ts:23 (addNode)
- scenario: Add a section named extra with a numeric member width to a property schema already holding width under another section. The section key passes validation and both controls end up bound to width. Adding a populated section should reject conflicting member keys just as adding its leaves individually would.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: validation checks only the inserted node's outer key
- confidence: sure

## Moving a section can overwrite one of its nested subsections
- where: packages/prefs/src/edit/schemaKeys.ts:64 (claimLeafKeys)
- scenario: Move an object section containing a subsection named width2 and a field width into another object that already holds width. The subsection key is left fixed, but the field is renamed to width2 because the destination scope does not contain the moved subsection. Object.fromEntries keeps only one of them, dropping the subsection or field depending on order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generated field keys ignore fixed sibling section keys
- confidence: sure

## Copying a section can silently discard a subsection
- where: packages/prefs/src/edit/schemaCopy.ts:106 (copyNodes)
- scenario: Copy a property section containing a numeric width and a subsection named widthAlias into an object field of the same property schema. The destination scope does not reserve the subsection's key. The numeric member becomes an alias named widthAlias, and the unchanged subsection has that same key. Object.fromEntries drops whichever entry came first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recursive copy allocates leaf keys without reserving local section keys
- confidence: sure

## Copying or moving a dotted field into a group creates an unreachable setting
- where: packages/prefs/src/edit/schemaEdit.ts:155 (shiftNodes)
- scenario: Move an object field keyed pose.x into a settings group. The move keeps pose.x as one key in group.children, but group lookup splits dots and searches for a child named pose first. The moved setting is unreachable by its generated value path, and aliases rebased to that path cannot resolve. Copying into the group creates the same invalid key.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaCopy.ts
- size: function
- cause: generated keys ignore whether the destination permits dots
- confidence: sure

## A moved section can claim a name already assigned to a moved leaf
- where: packages/prefs/src/edit/schemaEdit.ts:155 (shiftNodes)
- scenario: In a property schema, move box/style and other/width to the root together, where style contains a field width and the width section contains height. The first section claims width in leafKeys, but the second section consults only taken and keeps width as its section name. This creates a panel key clash that individual additions would reject. Copying the same sections has the same split between the two sets of keys.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaCopy.ts
- size: function
- cause: outgoing section keys do not see newly claimed descendant leaf keys
- confidence: sure

## Renaming a reused leaf can create overlapping value paths
- where: packages/prefs/src/edit/schemaKeys.ts:86 (keyProblem)
- scenario: Put the same numeric leaf object under width and height in a property schema, as callers can do with a reusable named type. Rename height to width.inner. The collision check skips width because its node has the same identity as height, and the resulting two controls try to store a scalar and a nested value at width.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaEdit.ts, packages/prefs-editor/src/PrefSchemaEditor/attributeKey.ts
- size: function
- cause: the rename exemption identifies the leaf object instead of its current key
- confidence: sure

## Exported aliases and clearable enums omit a required default
- where: packages/prefs/src/edit/schemaExport.ts:90 (printNode)
- scenario: Add an alias or mark an enum clearable, then paste the exported literal into a TypeScript schema declaration. The undefined default is filtered out, but PrefBase requires the property and the clearable enum branch requires default: undefined. The literal fails type checking.
- evidence: read
- severity: high
- fix:
- size: line
- cause: the undefined filter also drops required fields
- confidence: sure

## Name-based matches can consume a node with a known baseline origin
- where: packages/prefs/src/edit/schemaExport.ts:184 (pairNodes)
- scenario: Two baseline leaves a and b share a kind and label. Remove a and rename b to c, with originOf(c) returning b. The loop processes a first and pairs it heuristically to c, then reports b removed. The known origin should produce the move b to c and removal of a.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit origins are only prioritized within each iteration
- confidence: sure

## Accepting a schema submission restores an older action catalog
- where: packages/prefs/src/edit/oneAsset.ts:58 (oneAssetCodec)
- scenario: Reorder the action catalog, edit the schema, then submit through PrefSchemaEditor. Its submission contains only the schema. When the host accepts the schema and passes taken, the codec treats the catalog snapshot as submitted too. The unchanged catalog relative to the send is replaced with the original catalog, and the editor emits that older order through onActionCatalogChange.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the sent snapshot includes the separately managed catalog
- confidence: sure

## Enabling the action catalog skips reconciliation of an older schema submission
- where: packages/prefs/src/edit/oneAsset.ts:59 (oneAssetCodec)
- scenario: Submit a schema in an editor without an action catalog, then reload the stored draft and pending send with registered actions available. The schema-only draft has an explicit fallback, but afterTaken passes the old schema-only sent snapshot to the asset-set codec. That codec finds no schema asset id in the snapshot and leaves the draft root as-is instead of carrying only changes made after submission onto the accepted source.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sent format is inferred from the current baseline rather than from the snapshot
- confidence: sure

## Draft migration renames unrelated user data under unit keys
- where: packages/prefs/src/edit/upgrade.ts:12 (upgradeStored)
- scenario: Save a draft of a leaf with host metadata such as meta: { unit: { precision: 'survey' } }. Opening the draft rewrites the consumer's metadata to places: 'survey', even for a draft saved by the current version. The migration should preserve arbitrary metadata and restrict this rename to actual preference units.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: migration matches property names without schema context
- confidence: sure

## Renaming an entry field leaves conditions that read a specific entry behind
- where: packages/prefs/src/edit/valuePaths.ts:102 (rebased)
- scenario: A root-scoped test reads phases.0.mode, and the author changes the mode field in the list's entry schema to kind. The edit emits phases.*.mode to phases.*.kind, but matching tests only literal equality and prefixes. The valid condition keeps phases.0.mode and breaks instead of following to phases.0.kind.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: path rebasing treats the entry wildcard as a literal segment
- confidence: sure

## Opening a draft with actions disabled loses the schema part of a two-asset draft
- where: packages/prefs/src/edit/oneAsset.ts:47 (oneAssetCodec)
- scenario: Edit a schema while registered actions are available and save the draft. Reopen that editor and draft key in a host configuration without actions. The codec skips the asset-set reader and passes the assets envelope to the schema reader, which returns null because there is no top-level schema. The schema edits are unavailable even though the saved schema asset still applies.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: draft format is selected using the current catalog
- confidence: sure

## Editing a value-less row can break aliases to unrelated settings
- where: packages/prefs/src/edit/schemaEdit.ts:43 (aliasesOf)
- scenario: In a property schema, place a label keyed pose, a numeric field keyed pose.x, and an alias of pose.x. The editor allows adding pose.x after the label. Deleting the label also deletes the still-valid alias because pose.x starts with pose.; renaming the label similarly changes the alias target through the value-path rebaser. The setting and its alias should survive either label edit.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/valuePaths.ts
- size: function
- cause: value-less leaves are treated as owning a whole value subtree
- confidence: sure

## The automatic key generator drops accented letters
- where: packages/prefs/src/edit/schemaKeys.ts:19 (keyFromName)
- scenario: Enter Café mode in the add dialog and the generated key is cafMode. Enter É and the generated key is empty, so the dialog requires typing a key manually. Common Latin accents should retain their base letter when generating an ASCII identifier.
- evidence: read
- severity: low
- fix:
- size: line
- cause: tokenization drops accented characters before normalization
- confidence: sure

## Reordering comma-containing keys can disappear from the change list
- where: packages/prefs/src/edit/schemaExport.ts:215 (diffSchemas)
- scenario: Open a code-authored schema with sibling keys x and x,x, then reorder the two rows. Both relative orders serialize to x,x,x, so the change list reports no reorder. Existing keys that print quoted still need to be compared as distinct keys.
- evidence: read
- severity: low
- fix:
- size: line
- cause: order comparison uses an unescaped delimiter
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

<!-- done: 16 findings, files read: 15 -->
