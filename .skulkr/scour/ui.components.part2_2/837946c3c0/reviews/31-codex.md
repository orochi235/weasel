## A command that returns to the registry can steal the highlight
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:195 (CommandPalette)
- scenario: Highlight Beta with the keyboard. A plugin unregisters Beta, so the palette highlights Alpha as its fallback. If the plugin registers Beta again while the palette is open, the highlight jumps back to Beta without input. The user can press Enter intending to run Alpha and run Beta instead.
- evidence: read
- severity: medium
- size: function
- cause: the previous picked key survives its removal
- confidence: sure

## The selection summary loses capitalization when pluralizing all-caps labels
- where: packages/ui/src/components/CommandPalette/selectionSummary.ts:20 (pluralWord)
- scenario: A selection provider uses the singular label `VERTEX` for diagram vertices. One selected vertex reads `1 VERTEX selected`, but selecting two reads `2 Vertices selected` instead of preserving the label's casing as `2 VERTICES selected`.
- evidence: read
- severity: low
- size: function
- cause: irregular plurals preserve only initial capitalization
- confidence: sure

## The grid can report a closed disclosure while its next press closes it
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:124 (DataGridRow)
- scenario: For a row expandable while its details load, start expanded and return null until the details arrive. The button says “Show details” with aria-expanded=false. Clicking it removes the row from the expanded set, so it stays closed when the data arrives. Its label and ARIA state should agree with the next action, including when the detail row is temporarily absent.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx
- size: function
- cause: disclosure reports rendered content but toggles the requested state
- confidence: sure

## An empty detail list produces a disclosure and a blank detail row
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:70 (DataGridRow)
- scenario: With the default expandability test, return `row.messages.map(renderMessage)` directly from renderDetail. A row without messages yields an empty array, which React draws as nothing. The grid still offers “Show details” and opens a blank padded row.
- evidence: read
- severity: low
- size: function
- cause: the content test accepts empty React node collections
- confidence: sure

## The drag ghost keeps the previous column rendering after a same-ID column update
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:239 (DataGrid)
- scenario: During a drag, switch a numeric column to a different display unit while preserving its id. The body cells update, but the ghost keeps the previous unit for the rest of the drag. The ghost is meant to take a fresh static copy when the grid's column definitions change.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGridGhost.tsx
- size: function
- cause: ghost invalidation tracks column IDs and count only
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
<!-- done: 5 findings, files read: 19 -->
