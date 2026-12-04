# Findings: ui.components.part2_2

## A drop at the end of a grid whose last row is expanded draws its line between that row and its detail row
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:60 (DataGridRow)
- scenario: DataGrid with `onReorder` and `renderDetail`, last row expanded; drag a row below the last one. `dropSide(targetIndex = count, i = count-1, count)` gives `'after'`, so `.dropAfter > td` draws the inset line at the bottom of the last row's main `<tr>`, i.e. between it and its own detail row. The row actually lands after the detail row (detail rows travel with their owner), so the line shows a slot that does not exist. The line should be drawn at the bottom of the detail row when one is shown.
- evidence: read (dropSide in packages/ui-input/src/reorder.ts:83; DataGrid.module.css `.dropAfter > td`)
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGridRow.tsx, packages/ui/src/components/DataGrid/DataGrid.module.css
- size: line
- cause: drop-after mark only on the main row
- confidence: sure

## A dragged expanded row dims, but its detail row stays at full opacity
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:115 (DataGridRow)
- scenario: expand row A, drag it by its handle. `isDragging` adds `s.dragging` (opacity 0.4) to A's main `<tr>` only; the detail `<tr data-detail-of>` gets no class, so the content that moves with A reads as staying put. Both rows should take the dragging class.
- evidence: read
- severity: low
- size: line
- cause: dragging class applied to one of the row's two `<tr>`s
- confidence: sure

## A disabled grid's activatable rows still light up on hover
- where: packages/ui/src/components/DataGrid/DataGrid.module.css:96 (.clickable:hover > td)
- scenario: DataGrid with `onRowClick` and `disabled`. DataGrid drops `onRowClick` (DataGrid.tsx:96), but `activates` is still true, so each row keeps `s.clickable` and `.clickable:hover > td` paints `--wzl-surface-hover` under the pointer. The row looks like it can be clicked, with only the cursor saying otherwise. The hover rule should be excluded under `.grid[data-held='disabled']`, the way the cursor rule already is.
- evidence: read
- severity: low
- size: line
- cause: hover rule not gated on the hold
- confidence: sure

## Grid cells are hard-aligned `left`, so in a right-to-left layout text sits on the wrong side while numeric columns follow `end`
- where: packages/ui/src/components/DataGrid/DataGrid.module.css:16 (.table th, .table td)
- scenario: a DataGrid under `dir="rtl"`. Text headers and cells stay left-aligned, but `.table .numeric` uses `text-align: end` (also left in RTL), and the sticky header labels sit away from the reading start. The value should be `start`, matching the logical `end` that the numeric columns already use.
- evidence: read
- severity: low
- size: line
- cause: physical alignment value
- confidence: sure

## The palette's combobox points `aria-controls` at a listbox that is not rendered
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:235 (CommandPalette)
- scenario: open the palette and type a query that matches nothing, or open it without an `<ActionsProvider>`. The `<ul id={listId}>` is replaced by the "No matching actions." / "No actions available." div, but the input still carries `aria-controls={listId}`, an IDREF to a missing element, which is invalid ARIA. Set it only when the list renders, as `aria-activedescendant` already is.
- evidence: read
- severity: low
- size: line
- cause: unconditional aria-controls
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

<!-- done: 5 findings, files read: 18 -->
