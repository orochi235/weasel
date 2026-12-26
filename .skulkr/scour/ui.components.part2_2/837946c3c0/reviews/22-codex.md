## The selection footer pluralizes “quiz” as “quizes”
- where: packages/ui/src/components/CommandPalette/selectionSummary.ts:20 (pluralWord)
- scenario: A quiz editor supplies the singular kind label `quiz` for two selected objects through the documented selection context. The footer prints “2 quizes selected” instead of “2 quizzes selected”.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CommandPalette/selectionSummary.ts
- size: line
- cause: the generic z ending omits the doubled consonant
- confidence: sure

## CycleButton loses its accessible control name when an external label is absent
- where: packages/ui/src/components/CycleButton/CycleButton.tsx:78 (CycleButtonInner)
- scenario: A caller provides `aria-label="Theme"` and `aria-labelledby="theme-label"` with the external label rendered only in the expanded toolbar. In the compact toolbar the generated, hidden state fragment is still a valid ID reference, so the button is named “Auto — click for Light” and the accessible-name fallback to “Theme: Auto — click for Light” never runs.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CycleButton/CycleButton.tsx
- size: function
- cause: the generated ID reference shadows the fallback label
- confidence: sure

## Grouped reordering sends a display index to an input-order callback
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:139 (DataGrid)
- scenario: Extend the reorderable story with grouping and input rows `A1, B1, A2, A3`. The grid displays `A1, A2, A3, B1`. Nudging A2 down sends gap 3, so the story's splice logic reinserts A2 immediately before A3 and nothing moves. The input-order gap after A3 is 4.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx
- size: function
- cause: grouped drag indices are reported without translation
- confidence: sure

## A drag started before sorting can reorder the source rows
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:138 (DataGrid)
- scenario: Start dragging a handle, then sort with a second pointer or a focused header before releasing. The newly sorted handles refuse new presses, but the active drag still computes the destination against the sorted rows and calls the source-order reorder callback when released. Sorting should cancel the pending reorder.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx
- size: line
- cause: sorted refusal is applied to handles only
- confidence: sure

## A drag keeps its ghost and drop target when the grid becomes held
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:138 (DataGrid)
- scenario: Start a reorder, switch the grid to read-only or disabled while the pointer is down, then move or dwell near an edge. The active drag still moves the ghost, paints a drop line and can auto-scroll. The hold only gates the final callback. If the hold is lifted before release, the original press can commit the reorder.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx
- size: line
- cause: the grid never passes mid-press hold refusal to the drag hook
- confidence: sure

## A drag ghost keeps stale column widths when the grid layout changes
- where: packages/ui/src/components/DataGrid/DataGridGhost.tsx:18 (DataGridGhost)
- scenario: Drag a row and resize the containing inspector, or toggle its detail column using another input. The table can reflow while the tbody stays mounted. The drag ghost continues to lay out its content with the original header measurements, and a newly added leading column has no corresponding blank cell.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGridGhost.tsx
- size: function
- cause: live header measurements are cached by tbody identity
- confidence: sure

## Group headings are marked as headings for columns
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:172 (DataGrid)
- scenario: Read cells in a grouped grid with assistive technology. The heading such as “Chrome” labels a set of rows, but is marked `scope="colgroup"` and all groups share a single tbody, so the table has no semantic row group associating that heading with only the corresponding rows.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx
- size: design
- cause: row groups are represented by column-group headers in a shared row group
- confidence: sure

## The disclosure can claim an empty detail is expanded
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:69 (DataGridRow)
- scenario: A grid uses `rowExpandable` to skip computing details for collapsed rows. A row is marked eligible, but its detail renderer returns `null` once opened, for example because the details have been filtered away. The disclosure says “Hide details” and reports expanded with no detail row and no controlled element.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGridRow.tsx
- size: function
- cause: disclosure state and detail presence use different predicates
- confidence: sure

## Reordering the groups remounts surviving rows and their cell controls
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:170 (DataGrid)
- scenario: A grouped grid has editable cells. Edit an uncontrolled field in a surviving row in group B, then refresh the source rows so group B now appears before group A. Each group's rows sit in an implicit fragment keyed by array position. When the groups switch positions, the stable row IDs cannot preserve mounted rows across fragments, and the field loses its edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx
- size: line
- cause: group fragments use positional identity
- confidence: sure

## The drag ghost drops the caller’s row styling
- where: packages/ui/src/components/DataGrid/DataGridGhost.tsx:30 (DataGridGhost)
- scenario: Combine the reorderable and verdict-colored examples. With the supplied `rowClassName` tinting each row by verdict, the live row stays tinted during a drag but its ghost draws an untinted copy. The ghost preserves column classes but never receives the row class.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx, packages/ui/src/components/DataGrid/DataGridGhost.tsx
- size: line
- cause: the ghost has no row styling input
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
packages/ui/src/components/DataGrid/DataGridGhost.tsx
packages/ui/src/components/DataGrid/DataGridHead.tsx
packages/ui/src/components/DataGrid/DataGridRow.tsx

<!-- done: 10 findings, files read: 19 -->
