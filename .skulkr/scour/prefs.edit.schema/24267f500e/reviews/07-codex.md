## An inherited branch move can consume another node's explicitly claimed destination
- where: packages/prefs/src/edit/schemaExport.ts:209 (pairNodes)
- scenario: Move group `old` to `new`, move `old/x` separately to `spare/x`, and move `other/x` into `new/x`. Even with the three origins supplied, the inherited group move pairs `old/x` with `new/x` before consulting either child's explicit origin. The diff can attribute edits and moves to the wrong baseline node.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inherited path matching precedes explicit origin resolution
- confidence: sure

## Exported registered type references can be invalid TypeScript
- where: packages/prefs/src/edit/schemaExport.ts:99 (printNode)
- scenario: Register a leaf under type id `default` and export a schema using it. The identifier regex accepts the id, so the export emits `default` or `...default` as an expression. The registration id is valid as data, but the exported expression cannot parse.
- evidence: read
- severity: low
- fix:
- size: line
- cause: property-key validation used for variable references
- confidence: sure

## Copying an unchanged leaf can show up as a move in the origin-aware diff
- where: packages/prefs/src/edit/schemaCopy.ts:102 (copyNodes)
- scenario: In a preference schema, copy a number leaf `size` beside itself as `size2`. With no paths to rebase, both rows hold the same node object. The origin tracker returns `size` for both, so the diff reports a move from `size` to `size2` and an addition at `size` instead of just an addition at `size2`. Copying a group with no internal references shares its branch and triggers the same mix-up.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/nodeOrigins.ts, packages/prefs/src/edit/schemaExport.ts
- size: function
- cause: copied rows reuse identities used as origin keys
- confidence: sure

## Taking a submission can strip callbacks from a leaf renamed both before and after submission
- where: packages/prefs/src/edit/sent.ts:38 (afterTaken)
- scenario: Rename an encoded setting from `snap` to `snapping`, submit, and rename it again to `snapToGrid` while waiting. The host adopts `snapping`. Packing the later edit against the original baseline still emits a callback reference to `snap`. Carry keeps that reference on the new row, and unpacking against the adopted source drops the encoding because that source only has it at `snapping`.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/draft.ts
- size: design
- cause: carried code pointers stay relative to the pre-submission source
- confidence: sure

## Opening a legacy asset submission skips the unit migration for its schema
- where: packages/prefs/src/edit/oneAsset.ts:72 (oneAssetCodec)
- scenario: Reopen a stored submission of the supported form `{ schema: packedSchema }` whose number unit still has `precision`, while the live schema uses `places`. The sent reader runs the migration on the envelope, which does not descend into `schema`. When the submission is taken, the comparison can treat a pre-submission decimal-places edit as a later edit and replay it over the accepted value.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/sent.ts
- size: function
- cause: migration happens before submission envelope decoding
- confidence: sure

## Submitting a schema with bigint metadata throws during JSON serialization
- where: packages/prefs/src/edit/sent.ts:12 (packSent)
- scenario: Give a leaf plain metadata such as `{ featureMask: 1n }` and submit even an unrelated label edit. The source exporter supports bigint literals and metadata accepts the value, but draft packing leaves the bigint intact and the submission's JSON.stringify throws.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/draft.ts
- size: function
- cause: bigint values pass unchanged through the packed representation
- confidence: sure

## Key validation and clash markers disagree on dotted keys beside valueless rows
- where: packages/prefs/src/edit/schemaKeys.ts:200 (keyClashes)
- scenario: A property schema declares a label at `stroke` and a number at `stroke.width`. Adding the label to a schema with the number is rejected, and a move or copy numbers the label to avoid the same collision. An externally declared schema with both keys receives no clash marker, so the editor treats its existing arrangement differently from the same attempted edit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clash detection requires both rows to hold values while placement requires only the existing row to hold one
- confidence: sure

## A moved section's own condition can silently start reading a different field
- where: packages/prefs/src/edit/valuePaths.ts:218 (rebaseValuePaths)
- scenario: Group `g` contains an object `style` with a section that holds `on` and has `enableIf: { from: 'group', path: 'style.on' }`. Move the section under group `h`'s `style` object, where `on` already exists. Its member becomes `on2`, but the section itself is visited at `h.style`, which has no corresponding value move. With no prior group found for the section, its condition continues reading `style.on` and now gates the section on the unrelated destination field.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaEdit.ts, packages/prefs/src/edit/schemaCopy.ts
- size: design
- cause: a section shares its parent's value address and has no move entry of its own
- confidence: sure

## Moving an aliased setting into an object leaves its alias unusable
- where: packages/prefs/src/edit/schemaEdit.ts:125 (moveNodes)
- scenario: Create an alias of a regular top-level setting `speed`, then move `speed` into an open object leaf `options`. The edit is permitted and rewrites the alias to `options.speed`, but runtime alias lookup only resolves leaves outside objects, so the second control no longer resolves or renders its setting.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaCopy.ts, packages/prefs-editor/src/PrefSchemaEditor/treeDropRules.ts, packages/prefs-editor/src/PrefSchemaEditor/previewDrop.ts
- size: design
- cause: moving a setting can cross the alias lookup boundary without handling its aliases
- confidence: sure

## Swap mapping leaves saved history branches in the input value type
- where: packages/prefs/src/edit/swaps.ts:10 (mapSwaps)
- scenario: Take a branching history of schema swaps, undo a step, then make an alternate edit so the original future is serialized under `branches`. Mapping the snapshot to asset sets transforms both main stacks but leaves the saved branch's before and after values as bare schemas. A caller restoring that mapped history can receive a bare schema when switching to the saved branch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: branch entries bypass the swap mapper
- confidence: sure

## Schema export and diffs erase explicit undefined entries in metadata
- where: packages/prefs/src/edit/schemaExport.ts:70 (printValue)
- scenario: A preference's metadata changes from `{}` to `{ inheritedValue: undefined }`, which a consumer can distinguish with `Object.hasOwn`. Export prints both objects as `{}` and the comparison in `diffSchemas` likewise treats them as equal. For a named type, an override with this change is also elided.
- evidence: read
- severity: low
- fix:
- size: function
- cause: literal formatting discards own properties with undefined values
- confidence: sure

## Moving an existing integer-keyed row after a string-keyed row cannot change its order
- where: packages/prefs/src/edit/schemaTree.ts:177 (insertAt)
- scenario: Open a host-declared group with children keyed `2025` and `current`, then drag `2025` after `current`. The splice puts the entries in the requested order, but conversion back to an object enumerates the integer key first again. The editor still shows the original order even though it supports reading that key from the source schema.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/schemaEdit.ts, packages/prefs-editor/src/PrefSchemaEditor/treeDropRules.ts
- size: design
- cause: integer property enumeration takes precedence over insertion order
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

<!-- The listed packages/prefs/src/edit/upgrade.ts is absent from the working tree and frozen commit. The migration in draft.ts was read as supporting context. -->

<!-- done: 12 findings, files read: 14 -->
