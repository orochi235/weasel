## Saving a registered list or map type with unchanged object fields throws
- where: packages/prefs/src/edit/draft.ts:140 (packNode)
- scenario: Register a list type with an object item and use it unchanged or rename only the list. packAttrs emits only overrides, so out.item is undefined, but packNode assigns out.item.children unconditionally. Saving even an unrelated edit fails while packing a baseline or snapshot containing that leaf.
- evidence: read
- severity: high
- fix:
- size: function
- cause: structural packing assumes inherited item was emitted
- confidence: sure

## A malformed steps schema table prevents the valid draft from opening
- where: packages/prefs/src/edit/draft.ts:261 (openDraft)
- scenario: A stored draft has a valid savedAt and packed schema but steps.schemas is an object instead of an array. The optional map call throws before unpackSteps can catch the malformed data. The draft should open at its saved schema with no restored undo history.
- evidence: read
- severity: low
- fix:
- size: line
- cause: history preprocessing outside the validation boundary
- confidence: sure

## Draft decoding mistakes valid child keys for storage markers
- where: packages/prefs/src/edit/draft.ts:138 (packNode)
- scenario: Give a root child the valid key `$type` alongside another setting, then save and reopen a draft. The structural child map replaces the escaped attribute encoding with a raw object. unpack interprets the entire map as a typed leaf and removes the actual `$type` child. Other marker names such as `$from` can instead make opening throw.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: structural maps bypass marker escaping
- confidence: sure

## An existing numeric equality vanishes from the comparison picker when it has another clause
- where: packages/prefs/src/edit/conditionRows.ts:89 (clauseChoices)
- scenario: Open the valid test `{ path: 'count', is: 3, atLeast: 1 }`. clausesOf draws both clauses, but the equality picker receives selectedKey `is` with no matching option because clauseChoices always excludes it for multi-clause numeric tests. The existing equality should remain visible as the selected choice.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: creation restriction also filters out the current selection
- confidence: sure

## Adding the second bound to an exclusive comparison immediately makes the test impossible
- where: packages/prefs/src/edit/conditionRows.ts:133 (withBound)
- scenario: Click “and…” on `count > 3`. The emitted condition is `count > 3 && count <= 3`, so a control gated by it immediately disappears or disables until the second number is edited. The editor should seed a compatible range or wait for the second value before applying it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: opposite bound starts at an excluded endpoint
- confidence: sure

## Enabling Clearable on an enum entry leaves its previous default
- where: packages/prefs/src/edit/kindAttrTable.ts:68 (KIND_ATTRS)
- scenario: Change a list entry's kind to enum, which starts with default `a`, then enable Clearable in Entry attributes. The entry write replaces the outer item's object and bypasses setAttribute's enum check. The entry retains default `a` while its Default row disappears, violating the clearable enum contract.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx
- size: function
- cause: independent attribute edit violates dependent default invariant
- confidence: sure

## Optional custom flag attributes cannot be turned off when their control defaults to on
- where: packages/prefs/src/edit/kindSchemas.ts:208 (normalizeAttr)
- scenario: A custom kind registers an optional boolean attribute with a control default of true, and a leaf stores true. Toggling it off normalizes false to undefined, so the attribute form falls back to true again. The explicit false must survive the write.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: false treated as empty regardless of the attribute's default
- confidence: sure

## The structure tree misses invalid conditions inside typed object fields
- where: packages/prefs/src/edit/conditionMarks.ts:48 (conditionProblems)
- scenario: Use a registered object type with a field whose showIf reads a removed path. Typed objects have no visible children according to childrenOf, and the walker only examines their own conditions. The runtime schema checker still inspects the field and warns, while the editor shows no mark on the containing typed object. The same omission occurs when a typed object is a rowless entry or variant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visible children mistaken for all condition-bearing descendants
- confidence: sure

## Renaming a layout group changes which dialog setting its relative tests read
- where: packages/prefs/src/edit/layoutEdit.ts:7 (renameLayoutKey)
- scenario: A layout group named view contains a node testing `{ from: 'group', path: 'enabled' }` against the dialog's `view.enabled`. Renaming the layout group to display leaves the test relative to the renamed group, so it now reads `display.enabled` or reads nothing. The layout key edit should preserve the condition's pointer to the dialog setting.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: layout edits preserve relative syntax while changing its resolution context
- confidence: sure

## The condition picker omits a union's discriminator
- where: packages/prefs/src/edit/conditionLeaves.ts:49 (conditionLeaves)
- scenario: A union at `shape` has tag `type` and variants `circle` and `rect`. The checker resolves `shape.type` as an enum and accepts a test for `circle`. The picker only offers the entire union as set or unset, and a pasted discriminator test cannot edit its comparison as an enum.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: traversal enumerates object fields only
- confidence: sure

## Group-relative tests against a dialog cannot be picked as group-relative
- where: packages/prefs/src/edit/conditionLeaves.ts:67 (conditionLeaves)
- scenario: In a layout node inside group `view`, its dialog holds `view.enabled` while the layout holds no value there. The validator accepts `{ from: 'group', path: 'enabled' }`, but the picker offers only the absolute dialog path because it builds the relative choices before collecting the dialog's leaves.
- evidence: read
- severity: low
- fix:
- size: function
- cause: relative choices derived before overlay enumeration
- confidence: sure

## Item visibility marks suppress invalid group-relative paths
- where: packages/prefs/src/edit/conditionMarks.ts:27 (conditionProblems)
- scenario: A list in group `view` has an item showIf reading `{ from: 'group', path: 'missing' }`. The editor reports only that items cannot be hidden. The checker branch used here drops the group before checking the path, while the store resolves the group first and reports both the ineffective showIf and the missing `view.missing` path.
- evidence: read
- severity: low
- fix: packages/prefs/src/conditionCheck.ts
- size: line
- cause: item showIf recheck loses group scope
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
