## Filing actions merges distinct namespaces that share a title
- where: packages/prefs/src/edit/actionCatalog.ts:40 (fileUnder)
- scenario: Register `edit.undo` and `edit:compact` → both go into the same Edit group because the name match bypasses the namespace check, even though the prefixes differ and the catalog groups actions by key path.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: title fallback bypasses prefix validation
- confidence: sure

## A rejected bundle move reports a destination that was never written
- where: packages/prefs/src/edit/assetSetEdit.ts:84 (moveInAsset)
- scenario: Move the bundle at `p/inner` to the root, as in the bundle move test → editAsset rejects the shape and returns the original tree, but the result still says the row is at `inner`. That path names no row in the returned tree.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: move result ignores edit rejection
- confidence: sure

## A source deletion can erase an explicitly reordered draft row
- where: packages/prefs/src/edit/carry.ts:19 (carriedKeys)
- scenario: Reorder settings from Grid, Snap, Units to Snap, Grid, Units, then reopen the draft after the source removes Snap → Snap is dropped because its attributes were untouched, even though the reader moved it and the merge contract says moved nodes are the reader's own.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: reorder detection does not inform deletion handling
- confidence: sure

## Bundle changes omit the position of a newly inserted member
- where: packages/prefs/src/edit/bundleExport.ts:118 (reorders)
- scenario: Drag action C from Parts between existing actions A and B → the change list contains only an include for C with no position, since A and B still have the same relative order. Applying the change list by appending gives A, B, C while the exported bundle says A, C, B.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: ordering compares only surviving members
- confidence: sure

## Replacing a preset ID can hide the renamed preset's package in export
- where: packages/prefs/src/edit/bundleExport.ts:125 (touched)
- scenario: Rename bundle A in package P to C, then rename bundle B in package Q to A → the two rename changes name baseline IDs A and B, but the package map now resolves both IDs to Q. The export omits P and its edited bundle C.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: baseline and edited IDs share a lookup
- confidence: sure

## A copied bundle can keep the original bundle's ID
- where: packages/prefs/src/edit/bundleTree.ts:43 (bundleIdOf)
- scenario: Copy a bundle beside itself in the editor → the copy keeps the original bundle field and takes a numbered key such as editing2. Both groups then read as the same ID. The export treats the copy as a new bundle with the already occupied ID, and graph lookups overwrite one group's membership with the other's.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/assetEdits.ts
- size: function
- cause: copied ID indistinguishable from an initial key collision
- confidence: sure

## Flow diagrams draw unreachable tests as detached boxes
- where: packages/prefs/src/edit/conditionFlow.ts:115 (prefConditionFlow)
- scenario: Draw an All of group with an empty Any of group followed by a grid test → the empty group leaves no exits, yet the grid test still appears as an unconnected box. With two remaining tests the diagram also draws a detached path between them even though nothing can reach either.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: sequential drawing continues past a dead end
- confidence: sure

## Equivalent empty branches produce duplicate flow edges
- where: packages/prefs/src/edit/conditionFlow.ts:124 (prefConditionFlow)
- scenario: Under Any of, add two empty All of groups, each of which holds → both return the same start exit, which produces two identical start-to-end edges even though there is only one distinct route.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: parallel exits are concatenated without deduplication
- confidence: sure

## Editing inside a nested object discards fields lifted from its scalar
- where: packages/prefs/src/edit/attrAggregate.ts:74 (setObjectField)
- scenario: Define a stroke attribute with an object field for a nib whose fromScalar lifts a stored angle to an object, just as the supported stroke shorthand lifts a stored color. Select strokes with different scalar nib angles and edit their nib width → the aggregate can display the nested angles using the nested lift, but the write replaces each scalar with a width-only object and loses its angle.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: field writes lift scalars only at the outer attribute
- confidence: sure

## A colon in a plain action ID makes an unrelated action appear live
- where: packages/prefs/src/edit/actionLeaves.ts:31 (liveActionsFor)
- scenario: Register a plain action with ID `editor:save`, using the documented support for colons in action IDs, and open a catalog with a stale pref firing `editor` → the stale pref is treated as live and cannot be deleted through dissolve even though no action handles its key.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/actionCatalog.ts, packages/prefs-editor/src/PrefSchemaEditor/editorActions.ts, packages/prefs-editor/src/PrefSchemaEditor/useActionCatalog.ts
- size: design
- cause: bare IDs and variant keys share an ambiguous string representation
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
