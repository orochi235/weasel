# Findings: ui.components.part2_2

## The palette's settings dialog is titled with the bare item label, while its row shows the action-qualified title
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:206 (CommandPalette, PrefsDialog `title`)
- scenario: Take a dynamic entry of an action that carries settings and whose schema has no `name`, for example action "Fill" with item label "Red". The row shows `actionItemTitle(item)`, "Fill: Red". Choosing it opens a dialog titled `settingsOf.label`, just "Red", so the dialog never names the action it configures. Two places answer "what is this entry called" in two ways. The title should use `actionItemTitle(settingsOf)`.
- evidence: read (`actionItemTitle` in packages/routing/src/interactions/actions/actionItems.ts:66 prefixes the action label when the item label lacks it)
- severity: low
- size: line
- cause: raw `label` used instead of the shared title function
- confidence: sure

## A highlight picked before a registry re-read stays on its index and lands on a different entry
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:165 (CommandPalette, `picked` clamp)
- scenario: The user arrows to row 3 while the palette is open. The `ActionsRegistry` instance changes (a provider remounts), so `usePaletteItems` re-reads the list (usePaletteItems.ts:37). `picked` is only dropped when it is now past the end, so index 3 now highlights whatever entry sits there in the new list, and Enter runs an action the user never highlighted. The highlight should follow the entry's key, or reset when the list is re-read.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CommandPalette/CommandPalette.tsx, packages/ui/src/components/CommandPalette/usePaletteItems.ts
- size: function
- cause: highlight held as an index, not an item key
- confidence: likely

## DataGrid's drag-to-reorder draws no ghost, unlike every other reorderable list in the kit
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:107 (DataGrid, `useReorderDragList` use)
- scenario: Drag a row by its handle. `useReorderDragList` computes `state.ghost` on every move (useReorderDragList.ts:277, 280), and ItemList, Tree and PageTabs render it with `DragGhost`. DataGrid ignores it, so nothing follows the pointer; the user sees only a 2px drop line and the source row faded to 0.4. The same gesture looks different in two lists.
- evidence: read (grep shows `state.ghost`/`DragGhost` in ItemList, Tree, PageTabs and never in DataGrid)
- severity: low
- size: function
- cause: ghost state computed but not rendered
- confidence: sure

## Text cells use physical `left` alignment beside logical `end` for numeric cells, so RTL grids misalign
- where: packages/ui/src/components/DataGrid/DataGrid.module.css:17 (`.table th, .table td`)
- scenario: Render a DataGrid under `dir="rtl"`. Numeric columns align to `end` (the left edge in RTL), but every text header and cell is pinned `left` as well, so text columns read against the wrong edge. Expected: `text-align: start`.
- evidence: read
- severity: low
- size: line
- cause: physical alignment value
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

<!-- done: 4 findings, files read: 18 -->
