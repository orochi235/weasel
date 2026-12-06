# Findings: ui.components.part2_2

## A sorted DataGrid's drag handles report a move the consumer cannot apply, so the row snaps back
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:117 (DataGrid, `useReorderDragList` items from `shownRows`)
- scenario: a grid with `onReorder` and sortable columns (the default; only the story turns sorting off). The user clicks a header to sort, then drags a row or presses Alt+Down on its handle. `onReorder(ids, target)` gets `target` as a gap index into the *sorted* order, but the sort state is internal (no `sort`/`onSortChange` prop, `sortedRows` not exported), so the consumer can only apply it to its input order, which lands the row somewhere unrelated; and whatever it does, the grid re-sorts and the row draws back in its sorted place. The handles stay live and the seam and ghost promise a move that never shows. Should: either refuse reordering while a sort is active (handles disabled, or the sort cleared on drag start), or report the target in input order.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx, packages/ui/src/components/DataGrid/DataGridRow.tsx
- size: function
- cause: reorder indices measured against a view order the consumer cannot see
- confidence: likely

## A natively disabled sort header still shows a pointer cursor and recolors on hover
- where: packages/ui/src/components/DataGrid/DataGrid.module.css:40 (.sortButton, .sortButton:hover)
- scenario: `<DataGrid disabled>` with no reason: `hold.button(false)` gives each sort button `disabled` (not `data-disabled`), and the only not-allowed rule is `.sortButton[data-disabled]` (line 121), so the header keeps `cursor: pointer` and `.sortButton:hover` brightens it, advertising a sort that does nothing. With a reason (`data-disabled`) the cursor is right but `:hover` still recolors. Should: `.sortButton:disabled, .sortButton[data-disabled]` take `not-allowed`, and hover recolor only an enabled button.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGrid.module.css
- size: line
- cause: disabled selector covers only the marked form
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

<!-- done: 2 findings, files read: 18 -->
