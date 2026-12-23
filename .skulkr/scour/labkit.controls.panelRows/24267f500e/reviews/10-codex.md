## A disabled cell in a partially enabled pair exposes an inert reset as enabled
- where: packages/labkit/src/controls/panelNode.tsx:238 (pairedRow)
- scenario: Pair two numeric settings, give one an enableIf that currently fails, and leave that setting changed from its default. Its input disables, but its reset stays keyboard-focusable and appears enabled because the other cell keeps the row enabled. Activating it does nothing because the reset planner skips disabled paths.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/panelNode.tsx
- size: line
- cause: cell-level disabled state omitted from reset
- confidence: sure

## Empty error entries can make a pair show a blank validation alert
- where: packages/labkit/src/controls/rows.tsx:37 (pairError)
- scenario: Give two paths in a pair error entries of false and an empty string, as with two conditional validation messages on valid settings. The pair wraps them in a fragment array and forwards it as an error, which marks the row invalid and shows a whitespace-only alert.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/rows.tsx
- size: line
- cause: error aggregation retains non-messages
- confidence: sure

## Switching schema can resolve a cycle using the previous schema’s auto paths
- where: packages/labkit/src/controls/panelAuto.ts:31 (usePanelAuto)
- scenario: Render a panel whose two independent numeric settings both start auto. Replace its schema with one at the same paths where each resolver reads the other, but only one starts auto. The hook queues the new set and returns the old set in the current render. ControlPanel immediately resolves both paths and throws before React can render with the queued set. With the new schema's initial set, one value stays pinned and resolution succeeds.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelAuto.ts
- size: line
- cause: stale auto set returned during schema transition
- confidence: sure

## Hiding the first tab can reset the pick across a hidden separator
- where: packages/labkit/src/controls/panelPaths.ts:55 (tabRunKey)
- scenario: Lay out Tab A, a hidden ordinary row, then Tabs B and C. The render walk skips the hidden row and draws one strip. Pick C, then hide A through a showIf. B and C remain together, but the key scan stops at the hidden ordinary row and changes the strip key from A to B. GroupTabs remounts and opens B even though C is still available.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelRows.tsx, packages/labkit/src/controls/panelPaths.ts
- size: function
- cause: tab grouping and tab keys use different visibility rules
- confidence: sure

## Lab tab groups drop their descriptions
- where: packages/labkit/src/controls/panelRows.tsx:130 (panelRows)
- scenario: Give a group a description explaining the settings inside it and draw it as a tab. Opening it in ControlPanel shows only its rows, losing the description that the Prefs tab pane renders for the same schema.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: tab content includes only child rows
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

<!-- done: 5 findings, files read: 8 -->
