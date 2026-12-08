## Dotted section fields can make a condition picker use the wrong type
- where: packages/prefs/src/edit/conditionLeaves.ts:61 (conditionLeaves)
- scenario: A property section declares an object at `style` with a numeric `width` child and a separate boolean leaf at `style.width`. The picker emits two entries with the same key, and `conditionLeafOf` returns the numeric leaf if the object comes first. The validator resolves the exact boolean field, so picking a numeric comparison can immediately produce a bad-condition mark. The picker should offer the resolved boolean leaf once.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: path enumeration ignores exact-field precedence
- confidence: sure

## Shared union enum fields hide options from later variants
- where: packages/prefs/src/edit/conditionLeaves.ts:45 (fieldsOf)
- scenario: Two shape variants both declare a `fill` enum, with `solid` in the first and `gradient` in the second. A test on `shape.fill` for `gradient` is valid and can hold, but the editor sources its choices from the first variant, so a user cannot author the test with the picker. The choices should include the options the field can hold across variants.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared enum uses only the first variant's options
- confidence: sure

## Conditions inside typed objects can escape the tree's problem marks
- where: packages/prefs/src/edit/conditionMarks.ts:50 (conditionProblems)
- scenario: A named object type contains a field whose `showIf` reads `enabled` in the declaring group. Place the type in a group with no `enabled`. Store validation checks the field and reports the missing leaf, while the editor skips it because `childrenOf` suppresses the fields of typed objects. The problem should be marked on the typed object's visible row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: validation traversal depends on visible tree slots
- confidence: sure

## A supported bigint in schema metadata prevents reopening a draft
- where: packages/prefs/src/edit/draft.ts:311 (openDraft), packages/prefs/src/edit/draft.ts:110 (pack)
- scenario: A host gives a string pref `meta: { externalId: 123n }`, then a user edits its name and saves. Web Storage writes the bigint as decimal text. Reopening throws when `openDraft` stringifies the live baseline, because `pack` leaves the bigint in it. Packing should preserve the bigint in a JSON-safe representation so the draft opens and keeps the metadata type.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bigint passes through the draft packer unencoded
- confidence: sure

## Shared code references can reopen against the wrong source node
- where: packages/prefs/src/edit/draft.ts:88 (codeOrigins)
- scenario: Two action leaves start with the same callback. The user renames the first action's key in a draft. The host separately changes only the second action's callback. The draft references the second action's old path for both callbacks, so reopening makes the renamed first action run the second action's new callback. Its reference should follow the first action's original source slot.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: a single origin per code value collapses distinct source slots
- confidence: sure

## A non-clearable enum's Default control lets the user remove its default
- where: packages/prefs/src/edit/kindSchemas.ts:89 (valueAttr)
- scenario: Select a non-clearable enum with a default and clear the editor's Default control. Its synthesized enum has `clearable: true`, so it emits `undefined` and the schema editor deletes the default. The control should require one of its options so that the non-clearable enum keeps a default.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: optional Auto value and required Default use the same clearable control
- confidence: sure

## A clearable collection entry keeps the default it was supposed to give up
- where: packages/prefs/src/edit/kindSchemas.ts:115 (entryAttrs)
- scenario: Change a list's entry to an enum, then toggle its Clearable attribute on. The entry handler writes only `item.clearable`, leaving `item.default: 'a'`. The Default row disappears, but a newly added entry still starts as `a`. Turning Clearable on should clear the entry's default, as the top-level enum edit does.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx
- size: function
- cause: entry attribute edits bypass enum default normalization
- confidence: sure

## A layout rename breaks conditions that read its own settings
- where: packages/prefs/src/edit/layoutEdit.ts:7 (renameLayoutKey)
- scenario: Open a hand-edited layout containing its own boolean `enabled`, and a row with `showIf: { path: 'enabled' }`. The condition resolves to the layout setting. Rename it to `visible`. The layout accepts the rename but the condition still reads `enabled`, going false or falling through to a dialog setting with that name. The edit should rebase conditions that resolved to the local setting.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: layout edits treat every condition path as an external reference
- confidence: sure

## A reused leaf object gives edits at different paths the same baseline origin
- where: packages/prefs/src/edit/nodeOrigins.ts:26 (trackOrigins)
- scenario: A host reuses one plain boolean leaf object at both `left` and `right`. The user changes only the name at `right`, which creates a fresh leaf there. Tracking gives that fresh leaf the original object's `left` origin. The next export pairs `left` with `right` and `right` with `left`, reporting two moves for a single name edit.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaExport.ts
- size: design
- cause: node identity stands in for occurrence identity
- confidence: sure

## Adding a bound can create an empty range at a finite threshold
- where: packages/prefs/src/edit/conditionRows.ts:140 (withBound)
- scenario: A number condition says above `10000000000000000`. Click to add an upper bound. Adding 1 rounds back to the same number, so the new condition requires above and at most the same threshold. A finite representable value above the existing threshold should be used to seed the new bound.
- evidence: read
- severity: low
- fix:
- size: function
- cause: increment is smaller than the spacing between numbers
- confidence: sure

## The Default and Auto value controls omit the opacity slider for alpha colors
- where: packages/prefs/src/edit/kindSchemas.ts:90 (valueAttr)
- scenario: Edit the Default of a color pref with `alpha: true`, or turn on its Auto value and edit that. The synthesized color pref omits `alpha`, so the color field keeps any old opacity but offers no way to change it. Both controls should let the user set opacity when the source pref allows it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: color control construction drops the alpha option
- confidence: sure

## A custom leaf attribute named like a draft marker changes how the whole leaf is decoded
- where: packages/prefs/src/edit/draft.ts:124 (packAttrs)
- scenario: A custom pref kind uses a top-level string attribute `$from: 'catalog'`. Save a schema containing it and reopen. The leaf object is unescaped, so the unpacker interprets that attribute as a code origin and drops the leaf when no such source slot exists. The custom attribute and the rest of the leaf should round-trip as data.
- evidence: read
- severity: low
- fix:
- size: function
- cause: node attributes bypass marker escaping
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

<!-- done: 12 findings, files read: 13 -->
