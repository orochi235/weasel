## A disabled grid with no reason still shows a pointer cursor and hover highlight on its sort headers
- where: packages/ui/src/components/DataGrid/DataGrid.module.css:40 (.sortButton, .sortButton:hover, `.sortButton[data-disabled]`)
- scenario: `<DataGrid disabled>` with no reason anywhere. `hold.button(false)` then returns `{ disabled: true }` (controlHold.tsx:79), not `data-disabled`, so `.sortButton[data-disabled] { cursor: not-allowed }` never matches. The `all: unset` button keeps `cursor: pointer`, and `.sortButton:hover` still turns it `--wzl-fg`. The header looks clickable while the rows beside it show `not-allowed`. A disabled grid *with* a reason gets `data-disabled` and draws correctly, so the same state draws two ways depending on whether a reason exists.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGrid.module.css
- size: line
- cause: selector keys on `data-disabled` only, missing `:disabled`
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

<!-- done: 1 findings, files read: 18 -->
