# Findings: ui.components.part2_2

No defects I would defend to a fixer. I traced the following and found them correct or already ruled:

- `CommandPalette`: highlight fallback, `stepStop` on an empty or all-disabled list, Enter on a disabled row, the settings path (`readActionSettings` never returns null, so the form always opens), shortcut-chip keys (`bindingShortcuts` dedupes on the same token), and the IME guard. The settings form staying editable and `reasonLabels` replacing the defaults are both ruled in `docs/unruled.md`.
- `usePaletteItems`: it re-reads on open and on a registry change, and keeps the last list once closed.
- `describeSelection` and its pluralization of everyday kind labels.
- `CycleButton`: wrapping with an unlisted value or no options (both ruled), and `composeHandler`'s `preventDefault` contract.
- `DataGrid`: sorting (`getOwn`, nullish/NaN last), drag rows excluding detail rows through `rowSelector`, drop-indicator placement past an expanded last row, hold gating on sort, disclosure, handle and activation, and `fromControl` against an ancestor `[tabindex]`.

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
