# Findings: ui.components.part2_2

## DataGrid computes a drag ghost on every pointer move but never draws it
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:107 (DataGrid)
- scenario: a grid with `onReorder`, drag a row by its handle. `useReorderDragList` sets `state.ghost` on every move (re-rendering the whole grid each time), but DataGrid never renders a `DragGhost` from it. Nothing follows the pointer: the source row only dims to 0.4 opacity and a seam shows. `ItemList`, `Tree` and `PageTabs` all draw `DragGhost` from the same state, so the kit answers "what does a dragged row look like" two ways.
- evidence: read (`useReorderDragList.ts:277-280` sets `ghost`; grep shows no `ghost`/`DragGhost` in DataGrid)
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx
- size: function
- cause: ghost state dropped by consumer
- confidence: sure

## A drop after the last row draws its seam between that row and its open detail row
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:62 (DataGridRow)
- scenario: a grid with `onReorder` and `renderDetail`, with the last row expanded. Drag another row below the end. `dropSide` returns `'after'` for the last data row, and `.dropAfter > td` puts a 2px seam at the bottom of that data `<tr>`. That edge sits above its detail row, so the seam shows the drop landing between the row and its own details, when it actually lands after both. The same applies to the `'before'` seam: a drop into gap k draws on row k's top edge, which is right. Only the trailing edge is wrong.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGridRow.tsx, packages/ui/src/components/DataGrid/DataGrid.module.css
- size: line
- cause: seam drawn on the data row, not on the row group's last row
- confidence: likely

## `renderDetail` returning `false` (a valid ReactNode) draws an empty detail row
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:120 (DataGridRow)
- scenario: `renderDetail={(r) => r.note && <p>{r.note}</p>}` with `note: ''` returns `''`; a boolean condition returns `false`. `content != null` is true for both, so an expanded row gets a full-width, sunken-background detail `<tr>` with nothing in it, and the disclosure's `aria-controls` points at it. The doc says "Return `null` for no detail row", but the prop's type is `ReactNode`, and `cond && x` is the everyday idiom.
- evidence: read
- severity: low
- size: line
- cause: nullish check where an empty-render check is needed
- confidence: sure

## Text cells are aligned `left`, numeric cells `end`: wrong in RTL
- where: packages/ui/src/components/DataGrid/DataGrid.module.css:16 (.table th, .table td)
- scenario: a grid under `dir="rtl"`. Text cells and headers stay left-aligned, the far side from where the row starts, while `.numeric` uses the logical `end`. The two alignments are written in two different systems.
- evidence: read
- severity: low
- size: line
- cause: physical `left` beside logical `end`
- confidence: sure

## An empty-string kind gives a summary like "3 s selected"
- where: packages/ui/src/components/CommandPalette/selectionSummary.ts:23 (describeSelection)
- scenario: a selection context whose `kinds` are all `''` (a node type with no label). `typeof first === 'string'` passes, so `pluralize('', 3)` returns `'s'` and the footer reads "3 s selected" instead of "3 objects selected".
- evidence: read
- severity: low
- size: line
- cause: empty kind not treated as unknown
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
