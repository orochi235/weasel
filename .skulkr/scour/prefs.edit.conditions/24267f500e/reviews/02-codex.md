## Adding a second bound makes a strict numeric condition impossible
- where: packages/prefs/src/edit/conditionRows.ts:133 (withBound)
- scenario: Click “and…” on “is above 10” → the editor immediately writes “above 10 and at most 10”, hiding or disabling the affected control at every value. Adding an upper bound should seed a value on the valid side of the existing strict bound.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: opposite bound seeded at an excluded endpoint
- confidence: sure

## Clearing an enum membership list writes an invalid condition
- where: packages/prefs/src/edit/conditionRows.ts:118 (withValue)
- scenario: Remove the final selected option in an enum membership comparison → the row writes `in: []`, which the condition checker rejects. The edit needs to retain a valid comparison or prevent clearing the last option.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx
- size: function
- cause: empty membership operands accepted by editing
- confidence: sure

## Typed object fields can contain unreported condition errors
- where: packages/prefs/src/edit/conditionMarks.ts:48 (rowless)
- scenario: Give a list a registered object item type with a field whose `enableIf` reads a removed setting → the store's schema-wide checker finds the missing leaf, but the editor places no mark on the list. The typed item's fields have no tree rows and should be checked under the list's row. A standalone typed object also skips its fields in `walk`.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: tree visibility used as the boundary of condition validation
- confidence: sure

## The condition picker omits a union's discriminator
- where: packages/prefs/src/edit/conditionLeaves.ts:47 (add)
- scenario: A schema has a union at `shape` with tag `type` and variants `circle` and `square` → the checker accepts `{ path: 'shape.type', is: 'circle' }`, but the editor cannot author that test from the picker and shows pasted instances without enum controls. The picker should expose the discriminator with the same options the checker resolves.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/holding.ts
- size: function
- cause: condition leaf enumeration descends into objects only
- confidence: sure

## Saving a registered list or map with object entries throws
- where: packages/prefs/src/edit/draft.ts:140 (packNode)
- scenario: Register a list type with an untyped object item, instantiate it unchanged, and edit another setting → packing omits the inherited `item` from the typed leaf's overrides, then attempts to assign `children` to `out.item`. Draft packing should preserve the inherited item and save successfully.
- evidence: read
- severity: high
- fix: —
- size: function
- cause: inherited item assumed present in the packed overrides
- confidence: sure

## Draft reload interprets schema keys as serialization markers
- where: packages/prefs/src/edit/draft.ts:139 (packNode)
- scenario: Add a setting named `$type` or `$data` to a group and reopen the saved draft → the packed children map goes through the generic marker decoder, which replaces it with a fake typed leaf or with the decoded payload, losing or corrupting its settings. Child maps need the same marker escaping as ordinary data.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: manually packed child maps bypass marker escaping
- confidence: sure

## Invalid saved history can prevent a valid draft from opening
- where: packages/prefs/src/edit/draft.ts:261 (openDraft)
- scenario: Storage supplies a valid saved schema and `steps: { schemas: {} }` → calling `openDraft` throws before the guarded history decoder runs. It should open the saved schema with no undo or redo stacks.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: history transformation outside the decoding guard
- confidence: sure

## A moved action can acquire another action's callback on draft reload
- where: packages/prefs/src/edit/draft.ts:89 (codeOrigins)
- scenario: Actions A and B share a run callback in the baseline. Move A in the editor and save. A newer baseline changes only B's callback. On reopening, moved A resolves its saved callback through B and now invokes B's new behavior. The saved reference needs to identify A's original attribute.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: one origin per shared callback identity
- confidence: sure

## Changing a color default cannot set its opacity
- where: packages/prefs/src/edit/kindSchemas.ts:90 (valueAttr)
- scenario: Edit the Default or Auto value of a color preference with Alpha enabled → the generated color control hides opacity, even though the preference accepts transparent colors. The generated attribute needs to carry the leaf's alpha option.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: alpha omitted from the editable value schema
- confidence: sure

## A layout can gain settings inside an existing object
- where: packages/prefs/src/edit/layoutEdit.ts:29 (settingsIn)
- scenario: A hand-authored layout already contains an object leaf at `style`. Pass an edit adding a number field to that object → `gainsSetting` returns false because it only sees the existing object path, so `editAsset` accepts a new setting. The layout guard needs to account for the new field.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: setting enumeration stops at value containers
- confidence: sure

## Moving two layout settings backed by the same leaf object is rejected
- where: packages/prefs/src/edit/layoutEdit.ts:45 (gainsSetting)
- scenario: A hand-authored layout reuses one leaf object under two distinct keys in a group. Rename that group → both settings move, but the first destination consumes their single entry in `carried`, so the second is mistaken for an addition and the edit is refused. Each old occurrence needs its own allowance.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: identity set collapses multiple occurrences
- confidence: sure

## Undo leaves dead expanded paths in the live fold state
- where: packages/prefs/src/edit/folds.ts:29 (openAfterStep)
- scenario: Rename an expanded group to a fresh key and undo, then repeat with more fresh keys → each undo preserves the discarded key in the live expanded set. Reusing one of those keys can open a different group and the set grows with the number of discarded keys. Each step should retain only paths foldable in its destination.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/useAssetView.ts
- size: function
- cause: undo restores open paths without pruning paths that left
- confidence: sure

## Reused leaf objects lose their separate baseline origins
- where: packages/prefs/src/edit/nodeOrigins.ts:26 (trackOrigins)
- scenario: Reuse one number leaf object at keys `a` and `b`, then change the key and display name of `b` in separate edits → the changes view reports a removal and an addition instead of a move and name edit. Both original rows need distinct origins even when they share the same object.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaExport.ts
- size: design
- cause: node identity used as an occurrence identifier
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

<!-- done: 13 findings, files read: 13 -->
