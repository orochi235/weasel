## A disabled cell in a partly enabled pair can still reset its setting
- where: packages/labkit/src/controls/panelNode.tsx:238 (pairedRow)
- scenario: Pair two settings and give one an enableIf that currently fails. Once its value differs from default, its editor is disabled but its Reset button still writes the default. ResetControl gets no cell-level disabled flag, and PairedRow disables the enclosing scope only when both cells are disabled.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: disabled state passed only to the editor
- confidence: sure

## Lifting a setting into a heading removes its individual reset
- where: packages/labkit/src/controls/panelHeadings.tsx:52 (liftedControl)
- scenario: Mark an enum in a non-resettable group with .heading(), then select a value other than its default. The original row is filtered out and the heading renders only the editor and error. The reset that a normal row offers is gone.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: heading renderer omits row reset
- confidence: sure

## Resettable tab groups have no group reset
- where: packages/labkit/src/controls/panelRows.tsx:132 (rowsFor)
- scenario: Build a group with .as('tab').resettable() and edit two of its settings. The tab route renders the group's body directly, so the declared control for resetting everything beneath the group never appears.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelNode.tsx
- size: function
- cause: tab route bypasses group reset rendering
- confidence: sure

## A hidden non-tab row can cause an unchanged tab selection to be lost
- where: packages/labkit/src/controls/panelPaths.ts:56 (tabRunKey)
- scenario: Put tabs A, B and C in schema order with an always-hidden leaf between A and B. The visibility-aware walk puts all three in one strip. Select C and then hide A through a showIf change. The surviving B and C still share a strip, but the key walk stops at the hidden leaf and changes the strip key from A to B. GroupTabs remounts and picks B.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: tab identity ignores the run walk's treatment of hidden separators
- confidence: sure

## Suppressed cell errors can turn into a visible blank error on a pair
- where: packages/labkit/src/controls/rows.tsx:36 (pairError)
- scenario: Provide false for the two cells' error entries, as with conditional React content. Each value is treated as no error on a standalone row. The pair combines them into a non-null array of fragments containing only a space and marks the row invalid with a blank error.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: error aggregation filters only nullish values
- confidence: sure

## An auto draft survives switching to another schema and back
- where: packages/labkit/src/controls/panelAuto.ts:56 (usePanelWrites)
- scenario: With the panel managing auto, draft a number that starts auto, then switch to a schema with different leaf paths and back without editing the intermediate schema. The auto set reinitializes on both switches, but the draft map is checked only in edit handlers and still holds the first schema's snapshot. Start a new edit and press Escape. The old snapshot is restored instead of the value stored when the new edit began.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: lazy shape check misses an intermediate schema
- confidence: sure

## Files read

packages/labkit/src/controls/matrixTarget.ts
packages/labkit/src/controls/panelAuto.ts
packages/labkit/src/controls/panelHeadings.tsx
packages/labkit/src/controls/panelNode.tsx
packages/labkit/src/controls/panelPaths.ts
packages/labkit/src/controls/panelRows.tsx
packages/labkit/src/controls/rowAuto.ts
packages/labkit/src/controls/rows.tsx

<!-- done: 6 findings, files read: 8 -->
