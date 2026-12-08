## A moved branch can override an explicitly tracked child move
- where: packages/prefs/src/edit/schemaExport.ts:210 (pairNodes)
- scenario: Move group `a` to `b`, move its original child `a/x` elsewhere, then add a replacement `b/x`. Even when origin tracking identifies the original child at its new location, the parent-relative match pairs `a/x` with the replacement first. The diff should report the child move and the replacement addition.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaExport.ts
- size: function
- cause: parent-relative pairing precedes explicit child origins
- confidence: sure

## Cyclic schema metadata crashes export and draft packing
- where: packages/prefs/src/edit/schemaExport.ts:22 (containsCode)
- scenario: A host puts a plain object with a parent back-reference in a leaf's arbitrary `meta` record. Walking the record for export or for draft source origins revisits the cycle until a stack overflow. A cyclic attribute cannot be printed as a literal and should use the source reference that preserves other non-literal attributes.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaExport.ts
- size: function
- cause: recursive literal detection has no cycle detection
- confidence: sure

## Export and draft comparison collapse distinct symbol-valued metadata
- where: packages/prefs/src/edit/schemaExport.ts:22 (containsCode), packages/prefs/src/edit/schemaExport.ts:70 (printValue)
- scenario: A named pref type uses a symbol in its `meta` record and an instance overrides it with a different symbol. Symbol values pass the code check, then both print as `{}`. The override disappears from the type's source export and the packed draft. Non-literal symbol values should retain their source identity.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/schemaExport.ts
- size: line
- cause: symbol values fall through to object printing
- confidence: sure

## A legacy multi-asset submission skips migration of its schema
- where: packages/prefs/src/edit/oneAsset.ts:68 (oneAssetCodec.afterTaken), packages/prefs/src/edit/sent.ts:22 (openSent)
- scenario: Reopen a submission saved beside an action catalog before unit `precision` became `places`. The saved payload wraps the schema in a `schema` entry. The reader upgrades only the outer record; the codec unwraps the still-old schema and compares it against current drafts. An unchanged submitted unit is then treated as an edit, so it can override a subsequent source change to the unit.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/oneAsset.ts, packages/prefs/src/edit/assetSetCodec.ts
- size: function
- cause: schema migration runs before selecting the schema payload
- confidence: sure

## Alias creation can emit a key that manual insertion rejects
- where: packages/prefs/src/edit/schemaCopy.ts:59 (aliasNodes)
- scenario: Start with a code-authored nested setting whose key includes a hyphen, such as `line-width`, then add a link to it in another group. The editor only checks uniqueness, retaining `line-width` for the new alias even though adding or renaming to that key through the editor is rejected. Generated alias keys should satisfy the same key rules as manually added ones.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/schemaKeys.ts, packages/prefs/src/edit/schemaCopy.ts
- size: function
- cause: generated keys are made unique without applying editor key validation
- confidence: sure

## Copying a pref reports its original as the new row
- where: packages/prefs/src/edit/schemaExport.ts:195 (pairNodes), packages/prefs/src/edit/schemaCopy.ts:104 (copyNodes)
- scenario: Copy an ordinary pref `width` under a group to the same group, getting `width2`. Both rows hold the same object, so the editor's identity-based origin lookup returns `width` for both. Pairing ignores the original at its own path and reserves the copy as a move, reporting `width → width2` and an addition at `width`. The diff should report only the addition at `width2`.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaExport.ts, packages/prefs/src/edit/schemaCopy.ts
- size: function
- cause: an off-path origin wins even when the original is still at home
- confidence: sure

## Explicit undefined properties disappear inside literal attributes
- where: packages/prefs/src/edit/schemaExport.ts:39 (printInline), packages/prefs/src/edit/schemaExport.ts:70 (printValue)
- scenario: An app-defined leaf uses `{ color: undefined }` as a default and its renderer distinguishes a present color key from an absent key. The emitted schema uses `{}`. A named type's override between those two objects is also dropped because both print identically. Export and comparison should preserve the own property.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/schemaExport.ts
- size: function
- cause: literal rendering filters out own properties with undefined values
- confidence: sure

## Submitting a schema with a BigInt default throws
- where: packages/prefs/src/edit/sent.ts:8 (json)
- scenario: Submit a schema containing an app-defined leaf with a BigInt default such as `0n`. The source printer supports the literal and the draft packer leaves it as a BigInt, but submission calls `JSON.stringify` on the packed schema and throws. Submission should retain the same default the source export can represent.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/draft.ts
- size: function
- cause: packed format has no BigInt representation
- confidence: sure

## Accepting a submission can strip callbacks from a row moved again after submission
- where: packages/prefs/src/edit/sent.ts:36 (afterTaken)
- scenario: A local action at `a` has a `run` callback. Rename it to `b` and submit, then rename it to `c` while waiting for acceptance. The accepted source declares the action at `b`. Packing the current draft against the old baseline stores the callback as a reference to `a`; the merge keeps the post-submission addition at `c` with that reference. Unpacking against the accepted source then loses `run`, because `a` is gone. The draft action at `c` should retain the accepted action's callback.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/sent.ts, packages/prefs/src/edit/draft.ts
- size: design
- cause: packed code references keep their old baseline paths across the merge
- confidence: sure

## Renaming a field target leaves the field selector's auto value pointing at the old key
- where: packages/prefs/src/edit/valuePaths.ts:152 (rebasedScopes), packages/prefs/src/edit/valuePaths.ts:165 (rebasedLeaf)
- scenario: A `field` leaf uses `'width'` both as its default and as its `auto.value`. Rename the target `width` to `strokeWidth`. The default follows, but the unpinned selector still returns the deleted path because auto values are only searched for scope selectors. Scoped field fallback values have the same problem.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/valuePaths.ts
- size: function
- cause: only the field's direct default is recognized as a field reference
- confidence: sure

## Dotted-key validation depends on whether a valueless row is inserted first
- where: packages/prefs/src/edit/schemaKeys.ts:118 (keyProblem), packages/prefs/src/edit/schemaEdit.ts:24 (addNode)
- scenario: In a section root, add a label at `stroke` and a value leaf at `stroke.width`. Both additions succeed in that order. Adding the label second fails with a message about one value being inside another, despite the label storing no value. The same schema should be accepted in either order.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/schemaKeys.ts, packages/prefs/src/edit/schemaEdit.ts, packages/prefs-editor/src/PrefSchemaEditor/AddNodeDialog.tsx, packages/prefs-editor/src/PrefSchemaEditor/attributeKey.ts
- size: design
- cause: prefix checks know whether the existing leaf holds a value but ignore the incoming kind
- confidence: sure

<!-- packages/prefs/src/edit/upgrade.ts is absent at d793f27767eb6fb752981d7e9ee5ca022faa80e5. -->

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

<!-- done: 11 findings, files read: 14 -->
