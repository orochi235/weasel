## Keyboard navigation that scrolls the palette list hands the highlight to whatever row lands under a resting pointer
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:122 (PaletteRow onMouseEnter), :76 (PaletteList scroll effect)
- scenario: the pointer rests over the list, and the user presses ArrowDown past the visible rows. The effect calls `scrollIntoView`, which moves rows under the stationary pointer. Chrome fires mouseover/mouseenter after a scroll moves content under the cursor, so `onHighlight(idx)` runs for the row under the pointer and the highlight jumps back up from where the keyboard put it. Further arrows step from that row, so the user can't reach rows below. The highlight should follow the pointer only when the pointer actually moves, e.g. use `onMouseMove`, or ignore enter events until a real pointer move after a keyboard step.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CommandPalette/CommandPalette.tsx
- size: line
- cause: mouseenter treated as pointer intent
- confidence: likely

## A `renderDetail` that returns `false` or `''` renders an empty expanded detail row
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:63 and :121 (DataGridRow)
- scenario: `renderDetail={(r) => r.notes && <Notes …/>}` for a row with no notes returns `undefined`/`''`/`false`. `content != null` lets `''` and `false` through, so the grid draws a padded, sunken full-width `<tr>` with nothing in it, and `aria-controls` points at that row. The doc says to return `null` for no detail row, but the common `cond && <X/>` idiom yields `false`, and React treats `false` as "render nothing". Test for renderable content instead: `content != null && content !== false && content !== ''`.
- evidence: read
- severity: low
- size: line
- cause: nullish check on ReactNode
- confidence: sure

## A sorted column made `sortable: false` keeps its sort and arrow, with no way to clear either
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:107 (DataGrid sort state), packages/ui/src/components/DataGrid/DataGridHead.tsx:24
- scenario: the user sorts by "Scope", then the host re-renders the columns with `sortable: false` on Scope (the Reorderable story does exactly this to its columns). `sortedRows` still orders by Scope, and the header still shows ` ↑` with `aria-sort="ascending"`, but the sort button is gone, so the user can't get back to input order. The same happens with `defaultSort` naming a non-sortable column. Sorting should apply only to a column that is sortable, the same way it already ignores a column that no longer exists.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/rowSort.ts, packages/ui/src/components/DataGrid/DataGridHead.tsx
- size: line
- cause: sort state not validated against sortable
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

<!-- done: 3 findings, files read: 18 -->
