## Adding the second bound to a strict numeric comparison makes the range impossible
- where: packages/prefs/src/edit/conditionRows.ts:133 (withBound)
- scenario: In the condition editor, start at “is above 5” and click “and…” to add the upper bound. The new condition requires both >5 and ≤5, so the controlled row immediately disappears or disables regardless of value. The initial upper bound should leave a satisfiable interval. The same happens when adding a lower bound to “is below 5.”
- evidence: read
- severity: medium
- fix:
- size: function
- cause: opposite bound seeded at the excluded endpoint
- confidence: sure

## Changing an empty enum membership comparison creates a value the enum cannot hold
- where: packages/prefs/src/edit/conditionRows.ts:114 (withComparison)
- scenario: Uncheck all options in an “is one of” comparison on an enum with values a and b, then change the operator to “is.” The row stores an empty string, shows an unselected dropdown, and flags an unknown option even though a and b are available. The comparison should seed a selectable option when there is no previous choice to retain.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty previous selection bypasses the default option
- confidence: sure

## Draft packing throws for a registered list or map type with an object entry
- where: packages/prefs/src/edit/draft.ts:140 (packNode)
- scenario: Register a list type whose item is an untyped object, then use the type unchanged in a schema and edit another setting. Packing the baseline or draft omits the inherited item from the typed leaf's overrides, but packNode still writes out.item.children. Saving or opening the draft throws when it should preserve the inherited item.
- evidence: read
- severity: high
- fix:
- size: function
- cause: entry staging assumes inherited item exists in override data
- confidence: sure

## A marker-shaped node key corrupts a draft's entire sibling map
- where: packages/prefs/src/edit/draft.ts:138 (packNode)
- scenario: Rename a setting to the valid identifier $num, save, and reopen. The packed children map has a $num property and unpack treats it as a numeric marker, replacing the map with NaN and losing the siblings. The child map should use the same marker escaping as ordinary object data.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: structural maps bypass marker escaping
- confidence: sure

## An unreadable snapshot array prevents the saved schema from opening
- where: packages/prefs/src/edit/draft.ts:261 (openDraft)
- scenario: A saved draft has a valid schema and steps.schemas set to an object, such as after manual storage repair. openDraft calls .map before entering unpackSteps' catch and throws. It should recover the independently stored schema and discard the unreadable undo steps.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unguarded history preprocessing
- confidence: sure

## A valid pasted numeric condition can show a blank comparison picker
- where: packages/prefs/src/edit/conditionRows.ts:88 (clauseChoices)
- scenario: Paste { path: 'width', above: 2, atLeast: 5 } for a numeric setting. Both comparisons are valid and evaluated. clausesOf draws both controls, but each picker removes both lower-bound options because the other clause is also a lower bound. Each picker should retain its current comparison so the existing condition is readable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: filtering alternatives also removes the selected comparison
- confidence: sure

## Invalid conditions inside a registered object type receive no tree mark
- where: packages/prefs/src/edit/conditionMarks.ts:48 (conditionProblems)
- scenario: Use a registered object type with a child condition reading a root setting, then open it in a schema lacking that setting. The schema-wide checker traces the condition and finds the missing leaf. The editor never descends into the typed object's hidden children, so its containing row lacks the mark. The same omission affects typed object entries and typed union variants.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaTree.ts
- size: function
- cause: diagnostic traversal uses visibility-filtered children
- confidence: sure

## A layout cannot pick a group-relative reference to a setting in its dialog
- where: packages/prefs/src/edit/conditionLeaves.ts:67 (conditionLeaves)
- scenario: In a layout group named canvas, write a condition on the dialog's canvas.grid setting. The checker accepts { from: 'group', path: 'grid' } and resolves it through the dialog, but the picker only offers the absolute dialog path. Group-relative options should include the dialog's unshadowed settings beneath the same group path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: group-relative choices collected before overlay leaves
- confidence: sure

## Shared source callbacks can reopen bound to the wrong setting
- where: packages/prefs/src/edit/draft.ts:89 (codeOrigins)
- scenario: Two action leaves a and b use the same callback in the baseline. Re-key a to c and save. The moved action's callback is packed as a reference to b because the identity map kept the last occurrence. Change only b's callback in the source and reopen. Carry preserves the added c, which now runs b's new callback. It should retain the callback from a.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared code identity overrides the matching source slot
- confidence: sure

## A moved and renamed shared leaf loses its baseline identity
- where: packages/prefs/src/edit/nodeOrigins.ts:26 (trackOrigins)
- scenario: Reuse the same leaf object at two setting keys a and b. Rename the label of b in one edit and its key in the next. Tracking gives the changed b the origin a, so the baseline diff reports a removal and an addition instead of the move of b and its label change. Origins must distinguish the two baseline occurrences.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaExport.ts
- size: design
- cause: one weak-map origin for multiple placements of a node
- confidence: sure

## Layout validation rejects moving a setting when another setting fills its old path
- where: packages/prefs/src/edit/layoutEdit.ts:45 (gainsSetting)
- scenario: A hand-authored layout already holds settings a and b. A caller applies a single next tree moving b to c and a to b, keeping both leaf objects. gainsSetting rejects the edit because the old path b is still occupied, so it does not count b's old object as moveable. Both settings already belonged to the layout and the edit should be accepted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: path occupancy mistaken for preservation of the original setting
- confidence: sure

## The Paint Alpha attribute does not control opacity editing
- where: packages/prefs/src/edit/kindAttrTable.ts:72 (KIND_ATTRS)
- scenario: In the schema editor, turn Alpha off on a paint preference. The preview still offers the opacity control and allows translucent paint because paintFieldProps never passes the flag and PaintInput always enables alpha. The editable attribute promises control over this behavior.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/prefField.tsx, packages/ui/src/components/Properties/fieldControls.tsx, packages/ui/src/components/PaintInput/PaintInput.tsx
- size: design
- cause: schema attribute is disconnected from the paint control
- confidence: sure

## A number's Default and Auto value controls drop its endless setting
- where: packages/prefs/src/edit/kindSchemas.ts:85 (valueAttr)
- scenario: Edit the default of a number with max 100, endless 'max', and a valid Infinity default. The synthetic attribute leaf omits endless, so the numeric control rejects the stored Infinity as a usable value and cannot restore it after a finite edit. The same synthetic leaf is used for a numeric Auto value.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: numeric attribute schema omits endless and infinity presentation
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
