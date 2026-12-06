## Adding a second bound to a strict comparison creates an impossible range
- where: packages/prefs/src/edit/conditionRows.ts:133 (withBound)
- scenario: Add a bound to “is above 10” in the condition editor. It immediately saves “above 10 and at most 10”, turning the condition false for every value. The initial range should admit values until the author narrows it, or the editor should defer applying it until a boundary is entered.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx
- size: function
- cause: opposite inclusive bound seeded at the strict boundary
- confidence: sure

## Switching an empty enum membership test to equality selects a nonexistent option
- where: packages/prefs/src/edit/conditionRows.ts:113 (withComparison)
- scenario: With enum options `a` and `b`, clear the last checkbox in “is one of”, then switch the comparison to “is” or “is not”. The editor writes an empty string as the comparison value and flags it as an unknown option. It should seed a selectable value, as it does when no previous value exists.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty membership selections bypass the default-option fallback
- confidence: sure

## Saving an unchanged registered list with an object entry can throw
- where: packages/prefs/src/edit/draft.ts:135 (packNode)
- scenario: Register a list type whose item is a plain object leaf with children. Save a schema containing an instance that still shares the registered item. The type override pack omits `item`, then the tree pack tries to assign `out.item.children` and throws before the draft can be saved. The same path can fail when packing the baseline during open.
- evidence: read
- severity: high
- fix:
- size: function
- cause: tree packing assumes the type override contains an inherited item
- confidence: sure

## A legal child key can be read as draft serialization metadata
- where: packages/prefs/src/edit/draft.ts:135 (packNode)
- scenario: Name a group child `$num` and save and reopen the draft. The node pack writes the child map directly, so unpack interprets that map as a number marker and restores `children` as `NaN`. The key passes the schema editor's identifier rules and should round-trip.
- evidence: read
- severity: high
- fix:
- size: function
- cause: child maps bypass marker escaping
- confidence: sure

## An invalid saved history can prevent a valid draft from opening
- where: packages/prefs/src/edit/draft.ts:261 (openDraft)
- scenario: Open stored JSON containing a valid schema and `steps: { schemas: {} }`. The preparation step invokes `.map` outside the try/catch in `unpackSteps` and throws. The editor should recover the saved schema with no undo history.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: history preparation runs before guarded deserialization
- confidence: sure

## Draft storage loses variant data edits when a sibling variant holds code
- where: packages/prefs/src/edit/draft.ts:101 (pack)
- scenario: Save a schema whose union has an object variant with a function-valued field attribute. Change a serializable attribute on a different variant and save the replacement variants map. The map contains code, so the draft writes a reference to the baseline variants map and reopening loses the edit. The changed data should persist alongside the baseline callback.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: any code inside a variants map makes serialization replace the whole map with a baseline reference
- confidence: sure

## Condition marks skip the children of a typed object
- where: packages/prefs/src/edit/conditionMarks.ts:50 (walk)
- scenario: A registered object type contains a field whose condition names a missing pref. The schema checker visits the field, but the editor's condition-mark walk stops at the typed object because its fields have no rows and childrenOf returns undefined. The visible object row should carry the field's warning.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: diagnostic traversal uses display children for rowless object fields
- confidence: sure

## A valid numeric equality clause disappears from its own picker
- where: packages/prefs/src/edit/conditionRows.ts:86 (clauseChoices)
- scenario: Open or paste `{ path: 'count', is: 10, atLeast: 1 }`. The evaluator accepts the conjunction and clausesOf draws both clauses, but the comparison picker for the equality receives no “is” option even though its selected key is “is”. Existing equality should remain representable even when the editor disallows choosing a new one beside another clause.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: transition filter also removes the current comparison
- confidence: sure

## Draft undo snapshots can resolve to array properties instead of schemas
- where: packages/prefs/src/edit/draft.ts:219 (unpackSteps)
- scenario: A stored history op has `before: "length"` or an index pointing to a packed primitive. The lookup returns a number and the decoder accepts it as a schema, allowing the restored undo op to install a value with no schema tree. Invalid history should be dropped while retaining the valid draft.
- evidence: read
- severity: low
- fix:
- size: function
- cause: snapshot lookup tests only for undefined
- confidence: sure

## Entry visibility warnings suppress invalid group-relative reads
- where: packages/prefs/src/edit/conditionMarks.ts:25 (own)
- scenario: A list item has `showIf: { from: 'group', path: 'missing' }` in group `controls`. The editor reports only the forbidden item visibility. The runtime schema checker also reports the missing pref at `controls.missing`. The editor supplies the relative site and item flag together, but item-show validation recurses without the group, so it skips the path check.
- evidence: read
- severity: low
- fix: packages/prefs/src/conditionCheck.ts
- size: line
- cause: item-show recursive validation discards the group scope
- confidence: sure

## The condition picker omits declared fields of union variants
- where: packages/prefs/src/edit/conditionLeaves.ts:47 (conditionLeaves)
- scenario: A union pref `shape` has two object variants that both declare a boolean `locked` field. `{ path: 'shape.locked', is: true }` validates and evaluates, but the picker never offers that path and treats an existing test as having no matching leaf. A declared field with the same kind in every variant should be available like an ordinary object field.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: leaf collection descends through objects only
- confidence: sure

## The numeric default editor drops the leaf's endless bounds
- where: packages/prefs/src/edit/kindSchemas.ts:85 (valueAttr)
- scenario: Edit a number pref whose schema permits an endless maximum and defaults to `Infinity`. Its Default row copies the finite bounds but omits `endless`, so the numeric control treats the stored default as absent and cannot author that permitted value through the same control.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: copied number attributes omit endless
- confidence: sure

## Layout validation misses new settings inside an existing object or entry
- where: packages/prefs/src/edit/layoutEdit.ts:24 (settingsIn)
- scenario: Open a layout that already contains an object pref and add a new number field inside it. `editAsset` accepts the change because the old and new settings lists both contain only the object's path. The new nested value-bearing pref should be rejected by the layout's no-new-settings rule.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the settings walk stops at the first value-holding leaf
- confidence: sure

## Moving identically named settings can swap their baseline origins
- where: packages/prefs/src/edit/nodeOrigins.ts:40 (follow)
- scenario: Two number prefs have the same displayed name and different keys and defaults. Move both into another group in reverse order. The pairing used to carry origins matches the first old path to the first added name, even when the exact original node object is the other addition. The resulting diff reports the moves against the wrong baseline settings and can report spurious default changes.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaExport.ts
- size: function
- cause: ambiguous name pairing ignores node identity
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
