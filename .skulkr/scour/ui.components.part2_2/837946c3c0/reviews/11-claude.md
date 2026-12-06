# Findings: ui.components.part2_2

## An uncontrolled DataGrid keeps the expanded ids of rows that have left, so a returning id reopens and the set grows with row churn
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:176 (useExpanded)
- scenario: An uncontrolled grid with `renderDetail` gets the rows `[{id:'1'},{id:'2'}]`. The user expands row `1`. The host then replaces `rows` with a new batch that lacks `1` (an inspector cleared and refilled, say), and later with one that has an id `1` again for a different record. The new row `1` draws already expanded, because `own` still holds `'1'`; it should start closed. Every expanded id also stays in `own` for the grid's whole life, however many rows come and go, so the set has no bound. The ids that `onExpandedChange` reports also include rows that are no longer there.
- evidence: read. `own` is only ever replaced by `toggle`, which copies the whole current set. Nothing in `useExpanded` or `DataGrid` filters it against `rows`.
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx
- size: function
- cause: expanded set never pruned to the current row ids
- confidence: sure

## Files read
packages/ui/src/components/CommandPalette/CommandPalette.tsx
packages/ui/src/components/CommandPalette/index.ts
packages/ui/src/components/CommandPalette/selectionSummary.ts
packages/ui/src/components/CommandPalette/usePaletteItems.ts
packages/ui/src/components/ControlSize/ControlSize.stories.module.css
packages/ui/src/components/ControlSize/ControlSize.stories.tsx
packages/ui/src/components/ControlSize/ControlSize.tsx
packages/ui/src/components/ControlSize/index.ts
packages/ui/src/components/CycleButton/CycleButton.stories.module.css
packages/ui/src/components/CycleButton/CycleButton.stories.tsx
packages/ui/src/components/CycleButton/CycleButton.tsx
packages/ui/src/components/CycleButton/index.ts
packages/ui/src/components/DataGrid/DataGrid.module.css
packages/ui/src/components/DataGrid/DataGrid.stories.module.css
packages/ui/src/components/DataGrid/DataGrid.stories.tsx
packages/ui/src/components/DataGrid/DataGrid.tsx
packages/ui/src/components/DataGrid/DataGridHead.tsx
packages/ui/src/components/DataGrid/DataGridRow.tsx

<!-- done: 1 findings, files read: 18 -->
