# Findings: ui.components.part2_2

## DataGrid cells align text with physical `left`, so an RTL table puts text on the wrong side
- where: packages/ui/src/components/DataGrid/DataGrid.module.css:17 (.table th, .table td)
- scenario: a DataGrid inside `dir="rtl"` (Arabic, Hebrew UI): text columns and headers hug the left edge, away from where the row reads from, while `.numeric` columns use logical `end`. The two answers to one question disagree, and in RTL numeric and text cells land on the same side.
- evidence: read
- severity: low
- size: line
- cause: physical `left` where the file otherwise uses logical `end`
- confidence: sure

## The command palette does not scroll back to the highlighted row when a new query leaves the highlight index unchanged
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:78 (PaletteList effect)
- scenario: the palette opens with row 0 highlighted. The user scrolls the list with the wheel without moving the pointer across an enabled row, then types a letter. `picked` stays `null` and the highlight stays 0, so the effect keyed on `[highlight]` does not run. The list keeps its old scroll offset, and the highlighted first match (the one Enter runs) is out of view. It should scroll into view whenever the filtered list changes.
- evidence: read
- severity: low
- size: line
- cause: effect keyed on the index alone, not on the list it indexes
- confidence: likely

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
