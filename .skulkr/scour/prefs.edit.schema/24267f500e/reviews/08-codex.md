## A non-value row and a dotted value key are accepted in only one insertion order
- where: packages/prefs/src/edit/schemaKeys.ts:128 (keyProblem)
- scenario: In a section root, add a label at "pose", then a numeric leaf at "pose.x". Both additions work and keyClashes reports no problem. Add the same rows in reverse order and the label is rejected as a value-path overlap even though it stores nothing. Moving or copying the label into the same scope can also number it unnecessarily.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/schemaEdit.ts, packages/prefs/src/edit/schemaCopy.ts, packages/prefs-editor/src/PrefSchemaEditor/attributeKey.ts, packages/prefs-editor/src/PrefSchemaEditor/AddNodeDialog.tsx
- size: design
- cause: prefix collision checks know only whether the incumbent stores a value
- confidence: sure

## The editor cannot derive a key from common non-Latin names
- where: packages/prefs/src/edit/schemaKeys.ts:26 (keyFromName)
- scenario: Enter "颜色" or "Цвет" in the Add dialog's name field. The generated key is empty and the user must enter a separate ASCII key even though the helper documents returning empty for names without letters or digits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: name extraction recognizes ASCII letters only
- confidence: sure

## Submission acknowledgement can lose a moved leaf's callback
- where: packages/prefs/src/edit/sent.ts:39 (afterTaken)
- scenario: Rename an action leaf with a run callback from "clear" to "reset" and submit it. Rename it again to "resetView" while the submission is pending. The accepted source has the callback at "reset". Carry treats "resetView" as a new node and keeps its packed callback reference to "clear" in editedOn. Unpack resolves that reference in the accepted source, where "clear" no longer exists, leaving the action without its callback.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/draft.ts
- size: function
- cause: code references packed against one tree are resolved against another tree's paths
- confidence: sure

## Legacy multi-asset submissions bypass the packed schema upgrade
- where: packages/prefs/src/edit/sent.ts:23 (openSent)
- scenario: Reload a pending submission stored as an asset envelope whose schema uses unit.precision. The current draft and accepted source use unit.places. The upgrader treats asset IDs as node attributes and never visits the inner schema. On acknowledgement, three-way carry reads the spelling change as a post-submit edit and can retain the submitter's precision value over the host's accepted places value.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/oneAsset.ts, packages/prefs/src/edit/assetSetCodec.ts
- size: function
- cause: schema upgrade runs before unwrapping the asset payload
- confidence: sure

## Moving a section can silently create overlapping value paths inside an object
- where: packages/prefs/src/edit/schemaKeys.ts:106 (claimLeafKeys)
- scenario: Move a section containing a numeric "pose.x" leaf and a sibling subsection keyed "pose" into a different object leaf whose scope already has a numeric "pose" leaf. Section names inside objects do not reserve value paths. The sibling subsection overwrites the destination's "pose" leaf in the temporary collision map, letting "pose.x" keep its key and collide with the existing scalar. Copying a section between these objects in a preferences schema uses the same map merge.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaCopy.ts
- size: function
- cause: merging sibling names hides a scoped leaf from the prefix check
- confidence: sure

## Schema diff reports a copy as moving the original
- where: packages/prefs/src/edit/schemaExport.ts:197 (pairNodes)
- scenario: Copy a preferences leaf "grid" beside itself as "grid2". copyNodes reuses the leaf object and the editor's origin tracker returns "grid" for both occurrences. The diff claims "grid2" for the old leaf even though the original is still at "grid", so Changes reports a move plus an add at "grid" where the only change was adding "grid2".
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaCopy.ts
- size: function
- cause: origin matching claims a second occurrence of a still-present node
- confidence: sure

## A descendant's old suffix can override its tracked move
- where: packages/prefs/src/edit/schemaExport.ts:211 (pairNodes)
- scenario: Rename group "view" to "display", move its "grid" leaf to the root, and create a new leaf at "display/grid". The old "view/grid" has a tracked destination at root "grid", but the moved-parent shortcut matches it with the replacement under "display". The diff marks the moved leaf as an addition and treats the replacement as an edit of the original.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inferred descendant pairing precedes explicit origins
- confidence: sure

## Schema literals drop explicit undefined properties from data
- where: packages/prefs/src/edit/schemaExport.ts:70 (printValue)
- scenario: A custom renderer uses Object.hasOwn on a custom default such as "{ override: undefined }" to distinguish clearing an override from inheriting it. The exported literal changes it to "{}". The same printer is used to compare attribute values, so the diff also treats those two distinct defaults as equal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: data objects are printed with the omission rules for schema attributes
- confidence: sure

## Submitting a schema with a bigint default throws before sending
- where: packages/prefs/src/edit/sent.ts:8 (json)
- scenario: A custom pref uses a bigint default such as 9007199254740993n. Its TypeScript literal exports correctly, but Submit serializes the packed schema with plain JSON.stringify, which throws before the editor invokes the host's submission callback.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/draft.ts
- size: function
- cause: packed schemas leave bigint values unencoded
- confidence: sure

## A catalog that appears after mount is omitted from its draft
- where: packages/prefs/src/edit/oneAsset.ts:62 (oneAssetCodec.saveDraft)
- scenario: Mount a lone editor with an explicit original before its actions registry is available. When the registry appears, sort the Actions shelf and reload. The editor retains its initial catalog-less baseline, so saving uses the schema-only codec and projects the catalog out of the current value and every undo step. The shelf's sorting is lost even though the editor promises to keep it in the draft.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/PrefSchemaEditor.tsx, packages/prefs/src/edit/assetSetCodec.ts
- size: design
- cause: draft format is chosen solely from the initial baseline
- confidence: sure

## Moving an imported section with numeric keys can swap its references
- where: packages/prefs/src/edit/valuePaths.ts:70 (valueMoves)
- scenario: Move a section with fields keyed "1" and "2" from object "source" into object "target", which already holds a separate field "1". The move gives the incoming "1" the free key "12" and keeps "2". JavaScript enumerates the destination section as "2", "12", so the positional zip rewrites "source.1" to "target.2" and "source.2" to "target.12". Conditions that referred to the two imported fields now read each other's field.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/schemaKeys.ts, packages/prefs/src/edit/schemaEdit.ts, packages/prefs/src/edit/schemaCopy.ts
- size: design
- cause: descendant identity is inferred from enumeration order after rekeying
- confidence: sure

## A cyclic custom default crashes schema inspection and export
- where: packages/prefs/src/edit/schemaExport.ts:25 (containsCode)
- scenario: Open an app-defined preference whose default is a plain object with a parent or self reference. The attribute inspector and schema exporter recurse indefinitely over that reference and throw a stack overflow. The value has no equivalent in the emitted literal and can use the existing KEEP_FROM_SOURCE representation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive literal check has no cycle detection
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
packages/prefs/src/edit/valuePaths.ts

<!-- done: 12 findings, files read: 14 -->
