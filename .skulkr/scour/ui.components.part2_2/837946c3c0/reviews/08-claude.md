# Findings: ui.components.part2_2

No defects found that I would defend to a fixer. Checked and cleared along the way:

- CommandPalette: highlight fallback when every row is disabled (Enter is a no-op via `run`'s guard); `stepStop` wraps and lands on disabled rows by design; settings entries trigger through `useActionSettings`'s `onChange` with the item's params; reopen resets query and pick.
- usePaletteItems: items and enabled state are re-read on each open (new `items` array → `enabledByKey` memo recomputes).
- CycleButton: unlisted value goes to first / shift to last as documented; `composeHandler` honors `preventDefault`.
- DataGrid: `dropSide` puts the past-the-end marker on the last row, moved to its detail row; hold states gate sort, disclosure, activation and drag as the props doc says; `hold.button(false)` leaves sort reachable in read-only.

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

<!-- done: 0 findings, files read: 18 -->
