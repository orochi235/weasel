## The condition picker offers nested union fields that only one variant has
- where: packages/prefs/src/edit/conditionLeaves.ts:45 (fieldsOf)
- scenario: Two union variants both declare an object field named `style`, but only the first object declares `width`. The picker offers `shape.style.width` as if it were shared, and changing variant makes that input disappear. The picker should apply its shared-field rule to the full path. Reversing variant declaration order currently changes whether this path appears.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/conditionLeaves.ts
- size: function
- cause: only the first level is intersected before walking the first variant
- confidence: sure

## An edited union variant map can revert on draft reload
- where: packages/prefs/src/edit/draft.ts:123 (packAttrs)
- scenario: A union variant has a field with a custom encoding function. Change the label of a different field in a variant and save the resulting schema with `packDraft`. The whole code-bearing `variants` map becomes a reference to the baseline map, so reopening restores the old label. Pack the variant nodes and their editable fields individually, with references at the code-bearing attributes.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/draft.ts
- size: design
- cause: variants are packed as one code-bearing attribute
- confidence: sure

## Switching an empty enum membership test to its inverse selects an option
- where: packages/prefs/src/edit/conditionRows.ts:115 (withComparison)
- scenario: Clear all checkboxes in an enum's “is one of” row, then choose “is none of”. The result excludes the first option even though the user selected none. The comparison change should keep the empty list just as it keeps a nonempty list.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/conditionRows.ts
- size: line
- cause: an existing empty selection is treated as a missing operand
- confidence: sure

## A typed object can hide invalid conditions on its fields from the tree
- where: packages/prefs/src/edit/conditionMarks.ts:48 (conditionProblems)
- scenario: Register a typed object with a field whose `showIf` reads a removed path. Use the object as a list's item. The list receives no warning because the rowless traversal calls `childrenOf`, which deliberately closes typed objects. A directly placed typed object also skips those fields in the row walk. Schema validation still visits them, and the error should appear on the editor row that represents the object or item.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/conditionMarks.ts
- size: function
- cause: the warning walk uses visible children for closed objects
- confidence: sure

## A shared union enum exposes only the first variant's options
- where: packages/prefs/src/edit/conditionLeaves.ts:46 (fieldsOf)
- scenario: Both variants have a `mode` enum. One offers `fast`, the other offers `silent`. A condition on `shape.mode` can validly compare against `silent` and the checker accepts it, but the editor only offers `fast` if its variant is first. The options need to represent the variants that can supply the field.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/conditionLeaves.ts
- size: function
- cause: shared enum metadata is taken from the first variant
- confidence: sure

## Enabling Clearable on an enum entry leaves its old default in the schema
- where: packages/prefs/src/edit/kindSchemas.ts:121 (entryAttrs)
- scenario: For a list of enums with default `'a'`, turn on Clearable in the entry attributes. The entry's attribute is exposed, but the entry edit sets it on the nested object and keeps its old default. The editor then hides that default. A clearable enum must have an undefined default, as the editor already enforces when the enum is a top-level leaf.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx, packages/prefs/src/edit/schemaEdit.ts
- size: function
- cause: entry attribute updates bypass enum default normalization
- confidence: sure

## Color defaults and auto values lose the alpha control
- where: packages/prefs/src/edit/kindSchemas.ts:90 (valueAttr)
- scenario: Turn on Alpha for a color pref and try to set a translucent Default or Auto value. Both generated color controls omit the leaf's alpha flag, so the controls do not offer opacity. They should inherit the color leaf's alpha setting.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/kindSchemas.ts
- size: line
- cause: alpha is omitted from the generated color pref
- confidence: sure

## A bigint in a custom preference can crash reopening a saved draft
- where: packages/prefs/src/edit/draft.ts:311 (openDraft)
- scenario: Give a custom leaf a bigint default, then rename another leaf and save. The storage writer serializes the bigint as a string, but `openDraft` calls unguarded `JSON.stringify` on the packed live baseline, which still holds a bigint. Opening the editor then throws instead of restoring the draft and the bigint value.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/draft.ts
- size: function
- cause: the draft codec leaves bigint to inconsistent JSON conversions
- confidence: sure

## Shared leaf objects produce false moves in the change report
- where: packages/prefs/src/edit/nodeOrigins.ts:26 (trackOrigins)
- scenario: Reuse one immutable leaf object under `left` and `right` in a baseline, then edit a different leaf. The origin assigned to `right` is `left`, so the diff treats `left` as moved to `right` and the original `left` as newly added. Both unchanged occurrences should retain their own paths.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/nodeOrigins.ts, packages/prefs/src/edit/schemaExport.ts
- size: design
- cause: origins track object identity without distinguishing occurrences
- confidence: sure

## Renaming a layout's own setting breaks conditions that read it
- where: packages/prefs/src/edit/layoutEdit.ts:8 (renameLayoutKey)
- scenario: A preexisting layout owns a boolean `grid`, and one of its groups has `showIf: { path: 'grid' }`. Rename the setting to `lines` or move it inside a group. The condition still reads `grid`, so the group becomes hidden, or starts reading a different setting supplied by the dialog. Conditions that resolve to an owned setting should follow it. Dialog pointers and conditions that resolve to the dialog should retain their targets.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/layoutEdit.ts, packages/prefs/src/edit/assetSetEdit.ts
- size: design
- cause: layout tree edits bypass rebasing even for locally resolved conditions
- confidence: sure

## Renaming a union tag leaves its default without a recognized variant
- where: packages/prefs/src/edit/kindAttrTable.ts:83 (KIND_ATTRS union tag)
- scenario: Create a union with the default `{ type: 'a' }`, then edit Tag from `type` to `kind`. The generic attribute update gives the union a new discriminator while leaving its default under the old discriminator. Even with no persisted value, variant lookup for that default now fails. Rename the key in the default along with the tag or reject the edit until a valid default can be supplied.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaEdit.ts, packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx
- size: function
- cause: discriminator edits use independent attribute updates
- confidence: sure

## Converting to a custom kind can throw on a non-enum options attribute
- where: packages/prefs/src/edit/kindSchemas.ts:266 (carriesDefault)
- scenario: Register a custom kind with a string default and a required string attribute named `options`, then switch an existing string pref to it. The matching default types reach `options.some` on the seeded string, throwing and aborting the kind change. The enum membership check should run only for a destination whose schema defines enum options.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/kindSchemas.ts
- size: line
- cause: default conversion assumes every options field is an enum option array
- confidence: sure

## A custom node attribute can be read as a draft marker
- where: packages/prefs/src/edit/draft.ts:138 (packNode)
- scenario: Register a custom pref kind with a numeric attribute named `$num`, edit it, and save the draft. The untyped node is written with its raw attribute keys, so `unpack` reads the entire node as a number and discards the leaf. Marker-like attribute keys need the same escaping as marker-like keys in data objects.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/draft.ts
- size: function
- cause: node attribute bags bypass marker escaping
- confidence: sure

## In-memory folds change when the caller reuses its saved array
- where: packages/prefs/src/edit/folds.ts:49 (createFolds)
- scenario: Save a mutable array containing a folded path using `createFolds(undefined)`, then clear the array to reuse it for another asset. Reading the first asset's folds now returns an empty list. The storage-backed path saves a snapshot, and the in-memory path should also keep the contents as of the save.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/folds.ts
- size: line
- cause: in-memory save retains the caller's array
- confidence: sure

## Files read

packages/prefs/src/edit/conditionGroups.ts
packages/prefs/src/edit/conditionLeaves.ts
packages/prefs/src/edit/conditionMarks.ts
packages/prefs/src/edit/conditionRows.ts
packages/prefs/src/edit/document.ts
packages/prefs/src/edit/draft.ts
packages/prefs/src/edit/draftChangedAssets.ts
packages/prefs/src/edit/folds.ts
packages/prefs/src/edit/kindAttrTable.ts
packages/prefs/src/edit/kindSchemas.ts
packages/prefs/src/edit/layoutEdit.ts
packages/prefs/src/edit/loose.ts
packages/prefs/src/edit/nodeOrigins.ts

<!-- done: 14 findings, files read: 13 -->
