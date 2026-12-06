## Moving a section can overwrite one of its own members
- where: packages/prefs/src/edit/schemaKeys.ts:65 (claimLeafKeys)
- scenario: Move a section out of an object into another object that already has a field named `width`. The section has a field `width` followed by a subsection `width2`. The field is renamed to `width2`, then the subsection overwrites it in `Object.fromEntries`. Both members should survive the move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: leaf collision resolution does not reserve local subsection keys
- confidence: sure

## Copying a section can overwrite the alias for one of its fields
- where: packages/prefs/src/edit/schemaCopy.ts:106 (copyNodes)
- scenario: Copy a section containing a value leaf `width` and a subsection `widthAlias2` into another object under the property schema. If that destination object already has a field `widthAlias` but no `widthAlias2`, the copied leaf is allocated `widthAlias2` and the subsection overwrites it. The copy should preserve both.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recursive copies allocate leaf keys without reserving local subsection keys
- confidence: sure

## Adding a populated section can introduce duplicate value paths
- where: packages/prefs/src/edit/schemaEdit.ts:23 (addNode)
- scenario: Add a section containing a `width` leaf to a property schema that already has `width` under another section. The section's own distinct key passes validation, and both rows address the same value. The insert should check the incoming section's leaves against the destination scope.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaKeys.ts
- size: function
- cause: insertion validates only the outer node key
- confidence: sure

## Copying or moving a dotted property leaf into a group produces an invalid group key
- where: packages/prefs/src/edit/schemaCopy.ts:101 (copyNodes), packages/prefs/src/edit/schemaEdit.ts:155 (shiftNodes)
- scenario: Within a group-root schema, take a field stored as `line.width` inside an open object and move or copy it to the root group. Both operations can install the literal key `line.width` even though adding or renaming a leaf there rejects it, and the editor treats its value address as two steps. The operation should enforce destination key rules.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaKeys.ts
- size: function
- cause: automatic key allocation bypasses destination key validation
- confidence: sure

## Exported leaves with an undefined default are missing a required property
- where: packages/prefs/src/edit/schemaExport.ts:90 (printNode)
- scenario: Export a schema with an action, alias, or clearable enum, each with `default: undefined`. The TypeScript literal omits `default`, so assigning it to the corresponding pref type fails. The literal should keep the required property.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: export drops undefined-valued properties of untyped leaves
- confidence: sure

## Schema diff can match a moved node to the wrong original despite knowing its origin
- where: packages/prefs/src/edit/schemaExport.ts:184 (pairNodes)
- scenario: In the baseline, put two same-named number leaves under different keys, with the earlier leaf later deleted and the later leaf renamed to a new key. Supply the renamed leaf's actual origin. The earlier leaf's name fallback claims it first, so the diff claims the deleted leaf moved and the moved leaf was removed. Known origins should be reserved before guessing by name.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: origin matching and heuristic matching are interleaved
- confidence: sure

## Reopening a draft can rewrite current application data under a unit key
- where: packages/prefs/src/edit/upgrade.ts:12 (upgradeStored)
- scenario: Save a draft with consumer metadata `meta: { unit: { precision: 2 } }`, then reopen it. The migration rewrites that app-owned field to `places` even for a newly saved draft. The metadata should round-trip unchanged.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/draft.ts, packages/prefs/src/edit/sent.ts
- size: design
- cause: unversioned migration matches arbitrary data by property name
- confidence: sure

## Renaming a selector leaves the prefs scoped by it pointing to the old key
- where: packages/prefs/src/edit/valuePaths.ts:109 (rebasedLeaf)
- scenario: Rename an enum pref from `mode` to `displayMode` while a number pref declares `scopes: [{ selector: 'mode' }]`. The number pref continues to use the vanished selector path. The declaration and any matching selector references in its scoped default should follow the rename.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selector paths are missing from the value-reference walker
- confidence: sure

## Moving entry fields together can leave their relative conditions reading the wrong field
- where: packages/prefs/src/edit/valuePaths.ts:132 (rebaseValuePaths)
- scenario: Move `on` and `amount` from one list's object entry into another whose entry already has `on`. The moved switch becomes `on2`, but the moved amount's `enableIf: { from: 'item', path: 'on' }` keeps reading `on`, which is now the destination's unrelated switch. The condition should follow the switch it moved with.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaEdit.ts
- size: design
- cause: relative condition rebasing uses only the field's destination scope
- confidence: sure

## Removing a label can remove aliases to a surviving setting
- where: packages/prefs/src/edit/schemaEdit.ts:58 (removeNodes)
- scenario: In a property schema put a label at `line`, a value leaf at `line.width`, and an alias to `line.width`. These can coexist when the label was placed first. Remove the label. The removal cascade treats its key as a value-path prefix and removes the alias, even though the width survives.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/valuePaths.ts
- size: function
- cause: removal treats a valueless row as owning a value subtree
- confidence: sure

## Renaming a label can rewrite references to a different setting
- where: packages/prefs/src/edit/valuePaths.ts:59 (valueMoves)
- scenario: In a property schema place a label at `line` before adding the value leaf `line.width`. Rename the label to `heading`. Aliases and conditions on `line.width` are rewritten to `heading.width` even though the value leaf still lives at `line.width`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: valueless rows are treated as value-path prefixes during renames
- confidence: sure

## Acknowledging a schema submission can roll back action catalog edits
- where: packages/prefs/src/edit/oneAsset.ts:58 (oneAssetCodec)
- scenario: Reorder the Actions catalog and edit the schema in the single-schema editor, then submit and have the host acknowledge the schema through `original` and `taken`. The submission contains only the schema, but the codec marks the catalog sent too. If the catalog has no further edits, acknowledgment restores its original order and can emit that order back to the host. The catalog edits should survive schema acknowledgment.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/assetSetCodec.ts
- size: function
- cause: the sent snapshot includes an asset excluded from the submission
- confidence: sure

## Reusing a leaf declaration can bypass value-path collision checks
- where: packages/prefs/src/edit/schemaKeys.ts:86 (keyProblem)
- scenario: Use the same named number leaf object at two paths, `line` and `other`, in one property schema. Rename `other` to `line.width`. Validation skips both occurrences because they share an object identity, and now `line.width` nests inside another number's value. Only the occurrence being renamed should be exempt.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaEdit.ts
- size: function
- cause: exemption identifies the leaf object instead of its tree occurrence
- confidence: sure

## Moving a section out of an object can create a section-name conflict in the property panel
- where: packages/prefs/src/edit/schemaKeys.ts:65 (claimLeafKeys)
- scenario: In a property schema with a top-level `width` leaf, move an open object's section `style`, which contains a subsection `width`, to the root. The outer key is checked and leaf keys are reserved, but the nested section arrives as `width`. The edit creates a conflict that `keyClashes` reports and the panel's key list cannot distinguish. Incoming nested section names also need checking.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaEdit.ts
- size: function
- cause: subtree key claiming ignores nested section names
- confidence: sure

## Export and change tracking collapse negative zero to zero
- where: packages/prefs/src/edit/schemaExport.ts:49 (printValue), packages/prefs/src/edit/schemaExport.ts:62 (same)
- scenario: Set a number pref's default from `0` to `-0`. The export prints `0`, and the change list reports no default edit. Callers can distinguish the defaults with `Object.is` or use the sign in calculations. Both export and comparison should preserve it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: string conversion and strict equality discard the zero sign
- confidence: sure

## Export drops trailing holes from sparse arrays
- where: packages/prefs/src/edit/schemaExport.ts:52 (printValue)
- scenario: Store `Array(3)` in a custom pref's plain metadata to reserve three slots. Printing and evaluating it produces an array of length two because joining the mapped holes produces only two commas. The exported array should retain its length and positions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: array literal generation drops the trailing elision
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
