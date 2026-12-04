## DataGrid aligns text cells and headers with physical `left`, so in a right-to-left document every non-numeric column hugs the wrong edge
- where: packages/ui/src/components/DataGrid/DataGrid.module.css:17 (`.table th, .table td`)
- scenario: a DataGrid rendered under `dir="rtl"` (Arabic, Hebrew UI) → every text cell and header is pinned to the left edge, the trailing edge in RTL, while the numeric columns beside them use logical `text-align: end` (line 25) and flip correctly. The two rules disagree on which axis they mean: one physical, one logical. Text columns should start at the reading edge (`text-align: start`).
- evidence: read
- severity: low
- size: line
- cause: physical alignment value beside a logical one
- confidence: sure

## The drop line for "after the last row" draws between that row and its open detail row, not under the detail
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:63 (DataGridRow, `side === 'after' && s.dropAfter`)
- scenario: a reorderable grid with `renderDetail`, the last row expanded; drag another row below the bottom → `dropSide` returns `'after'` for the last row, and `.dropAfter > td` (DataGrid.module.css:90) draws its inset line at the bottom of the parent `<tr>`, which sits above the detail `<tr>`. The line shows the drop landing between a row and its own detail, while the drop actually puts the dragged row after both (the detail row follows its parent). The indicator should go on the bottom of the detail row when one is open.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGridRow.tsx, packages/ui/src/components/DataGrid/DataGrid.module.css
- size: function
- cause: drop marker set only on the parent row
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
