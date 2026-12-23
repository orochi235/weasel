## A canceled edit can restore a snapshot from a previous schema visit
- where: packages/labkit/src/controls/panelAuto.ts:56 (drafted)
- scenario: Start a draft on an auto setting in schema A, switch the mounted panel to schema B, and return to A without making any writes in B. A new draft on the same path reuses the prior stored value because the map was never cleared. Canceling writes the first edit's snapshot instead of the value held when the new edit began.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/panelAuto.ts
- size: function
- cause: schema transitions invalidate drafts only when a handler runs
- confidence: sure

## Hiding a leading tab across a hidden separator resets the selected tab
- where: packages/labkit/src/controls/panelPaths.ts:50 (tabRunKey)
- scenario: Put tabs A, B and C in schema order with a conditionally hidden leaf between A and B. With the leaf hidden, prefTabRuns makes one strip. Pick C, then hide A while B and C stay visible. The key changes from A to B because the backward walk stops at the hidden leaf, so React remounts the strip and opens B instead of keeping C selected.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: tab key walk and tab grouping disagree on hidden separators
- confidence: sure

## A disabled cell exposes a reset button that does nothing
- where: packages/labkit/src/controls/panelNode.tsx:238 (pairedRow)
- scenario: Pair X and Y, disable X with enableIf, and leave Y enabled while X has a non-default value. X's reset inherits the enabled state of the shared row and is exposed as actionable to keyboard and pointer users. Activating it does nothing because the reset plan filters disabled paths.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelNode.tsx
- size: line
- cause: cell disabled state omitted from reset control
- confidence: sure

## Two empty error values mark a paired row invalid
- where: packages/labkit/src/controls/rows.tsx:32 (pairError)
- scenario: Report false or an empty string for both paths of a valid pair, as with conditional React error messages. pairError includes both entries and returns fragments with a separating space. PropertyRow sees that array as an error and renders an empty alert on a valid row.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/rows.tsx
- size: function
- cause: empty messages counted before aggregation
- confidence: sure

## Lifting a setting into a heading removes its individual reset
- where: packages/labkit/src/controls/panelHeadings.tsx:30 (liftedControl)
- scenario: Mark a boolean in a non-resettable group as a heading control and change it from its default. The leaf is removed from the body and the heading shows only BareControl and the error. Its individual reset, which is available for the same setting as a regular row, disappears.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelHeadings.tsx
- size: function
- cause: lifted controls omit reset chrome
- confidence: sure

## Tab groups omit the reset requested by their schema
- where: packages/labkit/src/controls/panelRows.tsx:132 (rowsFor)
- scenario: Set resettable on a group drawn as a tab, open the tab, and change two of its settings. The tab path renders the body directly and never renders the group's reset, so neither the tab nor its content offers the declared group reset.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelNode.tsx
- size: function
- cause: tab rendering bypasses group actions
- confidence: sure

## A section label containing a hash can share collapse state with another heading
- where: packages/labkit/src/controls/panelHeadings.tsx:94 (sectionKey)
- scenario: In a panel with controlled collapse state keyed by the fold callback's key, put section Grid under group path Advanced#Layout and section Layout#Grid under group path Advanced. Both section keys become Advanced#Layout#Grid. Toggling one section also changes the other.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/panelHeadings.tsx
- size: line
- cause: unescaped section key delimiter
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

<!-- done: 7 findings, files read: 8 -->
