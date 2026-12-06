## Moving a section can silently delete a sibling subsection inside it
- where: packages/prefs/src/edit/schemaKeys.ts:64 (claimLeafKeys)
- scenario: Move a section containing a leaf named width and a sibling subsection named width2 from one object to another whose existing field is width. width2 is free in the destination's leaf scope, so the moved leaf is renamed to width2, and Object.fromEntries retains only one of the two moved members. Both should survive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: leaf allocation ignores subsection keys in the member record
- confidence: sure

## Copying a section can discard a subsection when its key matches a generated alias
- where: packages/prefs/src/edit/schemaCopy.ts:106 (copyOf)
- scenario: Within an object under a preferences group, copy a section that already contains a leaf width and a sibling subsection width2. The copy of width takes width2 because nested subsection keys do not appear in the object-wide leaf reservation map. The copied subsection also uses width2, so only one appears in the copy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: copied leaf keys are allocated without the copied section's local branch keys
- confidence: sure

## Inserting a populated section can create duplicate value paths
- where: packages/prefs/src/edit/schemaEdit.ts:22 (addNode)
- scenario: A section root already contains width. Add a section under a new key with its own width leaf. addNode only validates the heading's key, so both controls read and write width and keyClashes reports the resulting schema. Insertion should reject the conflicting contents or allocate distinct paths.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaKeys.ts
- size: function
- cause: insertion validates only the branch key
- confidence: sure

## Moving or copying a dotted object field into a group creates an unresolvable setting
- where: packages/prefs/src/edit/schemaEdit.ts:155 (shiftNodes)
- scenario: Drag or copy the valid object field stroke.width onto a preferences group. Both operations accept the leaf and preserve stroke.width as one child key. Group lookup splits the resulting value path into segments, so it searches for a child stroke and never finds the moved or copied setting. These operations should honor the group's single-segment key rule as addNode does.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaCopy.ts, packages/prefs/src/edit/schemaKeys.ts
- size: function
- cause: destination-specific key syntax is ignored by automatic allocation
- confidence: sure

## Moving two list fields together can retarget an item-relative condition to an unrelated field
- where: packages/prefs/src/edit/valuePaths.ts:134 (rebaseValuePaths)
- scenario: Move mode and detail from one list's object item to another list's item, where detail has enableIf { from: 'item', path: 'mode' } and the target already has a mode. The moved mode becomes mode2. Rebasing reads detail in the new entry and checks the new entry's mode against moves keyed by the old entry, so the condition still reads mode and tests the target's pre-existing field. The same loss occurs for group-relative conditions on a pair of leaves moved into a group with a conflicting key.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaEdit.ts
- size: design
- cause: relative references are resolved using only destination scope
- confidence: sure

## Accepting a schema submission can undo edits to the action catalog
- where: packages/prefs/src/edit/oneAsset.ts:58 (oneAssetCodec)
- scenario: In PrefSchemaEditor with an original baseline and an Actions pane, reorder catalog entries, edit the schema, and submit the schema. The submission excludes the catalog, but packSent records it and afterTaken merges it as if it had been submitted. When the host accepts the schema and the original catalog baseline still holds its initial order, the catalog reverts to that order.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/PrefSchemaEditor.tsx
- size: function
- cause: submission snapshot includes an asset excluded from the submission
- confidence: sure

## A pre-catalog submission is ignored if the editor reopens with a catalog
- where: packages/prefs/src/edit/oneAsset.ts:59 (oneAssetCodec)
- scenario: Submit a schema from an editor without an Actions pane and leave before acceptance. Reopen the same draft key with actions registered and a source that accepts the submission with an additional change. The legacy draft opens, but its sent snapshot is a bare packed schema and both.afterTaken looks only for a snapshot under the asset id schema. The schema skips the acceptance merge, so an accepted attribute can continue to show its submitted value instead of the host's accepted revision.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sent snapshots are decoded according to current catalog presence instead of their stored format
- confidence: sure

## Loading a current draft rewrites arbitrary setting data named unit
- where: packages/prefs/src/edit/upgrade.ts:12 (upgradeStored)
- scenario: A map or custom leaf has a default containing { unit: { precision: 2 } } as application data. Save and reopen it under the current editor version. The recursive migration changes the application's precision key to places despite the value being unrelated to PrefNumber units. The same mutation occurs for a saved submission read through openSent.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/draft.ts, packages/prefs/src/edit/sent.ts
- size: design
- cause: unversioned migration matches property names without checking schema context
- confidence: sure

## The diff can assign a move to the wrong original when two settings have the same label
- where: packages/prefs/src/edit/schemaExport.ts:184 (pairNodes)
- scenario: The baseline has two string leaves called Name, first a then b. Remove a and rename b to c. With originOf explicitly identifying c as originating at b, the loop processing a first fails its origin search and claims c by name. The diff then reports a moving to c and b removed, reversing the user's actual edits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: heuristic matching can consume destinations with an explicit origin
- confidence: sure

## Export changes bigint defaults into empty objects
- where: packages/prefs/src/edit/schemaExport.ts:45 (printValue)
- scenario: Export a custom leaf with a bigint default or an object default containing a bigint. The bigint is neither a scalar nor recognized as code, and Object.entries on it produces no entries, so 42n is exported as {}. A diff from 42n to 43n also disappears because both print the same way.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bigint falls through to the object printer
- confidence: sure

## Export drops the sign of negative zero
- where: packages/prefs/src/edit/schemaExport.ts:49 (printValue)
- scenario: A numeric default of -0 is exported as 0 because String(-0) is '0'. A setting consumer using the value as a signed direction, for example through Math.atan2, can read a different result. A change between the two defaults is also omitted by the equality check.
- evidence: read
- severity: low
- fix:
- size: function
- cause: number printing and equality collapse signed zero
- confidence: sure

## Removing or renaming a valueless row can break aliases to an unrelated setting
- where: packages/prefs/src/edit/valuePaths.ts:28 (valuePathsAt)
- scenario: A property schema has a label keyed stroke and a real value keyed stroke.width. That ordering is accepted by addNode because the existing label holds no value. Delete stroke and removeNodes deletes aliases to stroke.width as if the setting were inside the label. Rename the label and valueMoves instead causes the aliases to point at the renamed prefix. The independent stroke.width setting and its references should survive either edit.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaEdit.ts
- size: design
- cause: every node address is treated as a value subtree, including valueless rows
- confidence: sure

## Re-keying a reused leaf definition can bypass a value path collision
- where: packages/prefs/src/edit/schemaKeys.ts:86 (keyProblem)
- scenario: Reuse one number leaf object under the different keys width and height in a property schema. Rename height to width.inner. The width definition is the same object supplied as self, so the check skips width even though it is a different setting. The two resulting settings try to store a number and a nested value at width.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaEdit.ts, packages/prefs-editor/src/PrefSchemaEditor/attributeKey.ts
- size: function
- cause: self-exclusion compares definition identity instead of the edited key
- confidence: sure

## Accepting a submission can strip callbacks from a setting moved after submission
- where: packages/prefs/src/edit/sent.ts:37 (afterTaken)
- scenario: Submit a change while a leaf has a source-defined callback. Move that leaf to another key while the submission is pending. The accepted source recreates the callback at its original key with a new function identity. Packing the live edit against the accepted source cannot match the old function by identity and emits a reference to the leaf's new key. Unpacking against the accepted source finds no leaf at that key and discards the callback. The moved leaf should keep its source callback.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/draft.ts
- size: design
- cause: post-submission code origins are recomputed against the new source after the move
- confidence: sure

## A copied heading can end up with the same key as an alias inside it
- where: packages/prefs/src/edit/schemaCopy.ts:104 (copyOf)
- scenario: A property schema has a section keyed widthAlias containing the valued leaf width. Copy the section beside itself. The new heading gets widthAlias2, but that key is reserved only after copying the section's members. The alias for width therefore also gets widthAlias2. keyClashes flags the result and a panel that marks rows by key cannot distinguish the heading from the alias.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the heading key is reserved after allocating its descendant alias keys
- confidence: sure

## Renaming a setting leaves conditions inside named object types pointing at the old path
- where: packages/prefs/src/edit/valuePaths.ts:90 (mapNodes)
- scenario: A named object pref has a child whose enableIf reads the absolute setting path display.enabled. Rename enabled to active. The child is still part of the runtime object schema, but ownChildrenOf hides the fields of named types from the editor tree. The condition rebaser skips them too, so that field continues to read display.enabled and can become unexpectedly disabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reference traversal uses the editor's visible child slots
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
