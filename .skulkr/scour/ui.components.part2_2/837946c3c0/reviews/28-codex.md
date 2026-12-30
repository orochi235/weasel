## The palette cannot retry a command that was disabled in its snapshot
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:209 (run)
- scenario: Open the palette while an action gated on asynchronously loaded editor data is disabled. Once the data arrives without a change to the registered actions, Enter on that row still does nothing and clicking it never reaches run. The snapshot vetoes the attempt before live admission can observe that the action is now enabled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CommandPalette/usePaletteItems.ts
- size: function
- cause: stale enabled snapshot gates live admission
- confidence: sure

## The palette dismisses itself when an action declines to run
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:210 (run)
- scenario: Choose an enabled immediate action whose invoker returns the supported result 'pass' when it has no applicable edit. The palette closes before trigger returns false. The action has declined, so the palette should remain available to choose another command.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dismisses before checking dispatch outcome
- confidence: sure

## A palette highlight comes back when a removed command is registered again
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:195 (CommandPalette)
- scenario: Arrow to a command supplied by the active tool, switch tools so the command disappears, and then switch back without moving the pointer or highlight. While the command is absent the first enabled row is shown as selected, but the old picked key is still stored. The returning command takes back the highlight even though the component promises to fall back once the picked command leaves.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback does not clear the departed key
- confidence: sure

## A repeated CycleButton value makes later options unreachable
- where: packages/ui/src/components/CycleButton/CycleButton.tsx:62 (CycleButtonInner)
- scenario: A caller builds an option list by combining groups with a shared Auto choice, yielding Auto, Light, Auto, Dark. Clicking forward from Light emits Auto, then findIndex resolves to the first Auto. Continued forward clicks alternate between Auto and Light and never choose Dark. The API needs unique values or a way to distinguish repeated stops.
- evidence: read
- severity: low
- fix:
- size: design
- cause: controlled value cannot identify duplicate stops
- confidence: sure

## A DataGrid disclosure labeled Show details cancels an expansion
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:126 (DataGridRow)
- scenario: Use rowExpandable with detail that returns null until data loads, and open that row while the data is pending. The row reports closed and the button still says Show details. Press the button while waiting and its request to open instead removes the row from expandedIds. The detail then stays closed when the data arrives. The visible open request should agree with the next expanded state, including when pressExpands is enabled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx
- size: function
- cause: visible disclosure state and toggle source disagree
- confidence: sure

## Clicking a control inside a shadow DOM cell also activates its DataGrid row
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:16 (fromControl)
- scenario: Render a custom element containing a button in its open shadow root as a cell of a grid with onRowClick. A click on the button is retargeted to the custom element at the row listener. If the host has no widget role or tabindex, closest finds no inner control and the row activates as well. The grid promises to leave clicks on a cell's controls to those controls.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: checks the retargeted element instead of the composed event path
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
<!-- done: 6 findings, files read: 19 -->
