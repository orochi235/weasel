## The palette checks active-scope actions against the palette's own dependencies
- where: packages/ui/src/components/CommandPalette/usePaletteItems.ts:42 (usePaletteItems)
- scenario: Mount a palette at the root and activate a child canvas with its own selection dep registry. The action list resolves from that canvas, but a selection-dependent command's eligibility and enabled state are read from the root or with missing deps. Its row can be disabled even though triggering the action through the registry would succeed.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: function
- cause: action listing and enablement use different scope resolution
- confidence: sure

## The palette drops an action variant's world point when checking enablement
- where: packages/ui/src/components/CommandPalette/usePaletteItems.ts:53 (usePaletteItems)
- scenario: Register an immediate action with a variant that supplies `params.world` and an enabled predicate that requires its world-point argument. The palette disables that variant because it always passes undefined for the point. Registry trigger extracts the point from the same variant params and would admit the action.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted spatial argument in the enabled check
- confidence: sure

## Palette options execute before a mouse click is confirmed
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:144 (PaletteRow)
- scenario: Press the primary button over a destructive command, then drag away before releasing to cancel the click. The command has already run and the palette has closed. A click synthesized directly by assistive technology also cannot activate the option because it has no click handler.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: activation is bound to mouse down only
- confidence: sure

## CycleButton changes its value inside a read-only scope
- where: packages/ui/src/components/CycleButton/CycleButton.tsx:75 (CycleButtonInner)
- scenario: Wrap an ordinary CycleButton in ReadOnly and activate it with a click or Space. The selected option changes. Button treats only a button with a defined pressed prop as holding a value, so a normal CycleButton bypasses the scope.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a value control delegates read-only handling to an action button
- confidence: sure

## A reorder still commits after the grid becomes disabled or read-only
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:112 (DataGrid)
- scenario: Start dragging a row, then have a background save make the grid read-only while the pointer is still down. Release over a different insertion point and onReorder still runs. Holding the handle blocks new presses, but the existing pointer session invokes the grid's unguarded callback on release.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hold checked at drag entry only
- confidence: sure

## A row activates when a portaled control in its cell is clicked
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:17 (fromControl)
- scenario: A cell renders a button in a React portal, such as a popover's Apply button. Clicking it bubbles through the row's React subtree. Because the button is outside the row's DOM subtree, fromControl returns false and the click also calls onRowClick.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: portal events fall through the containment check
- confidence: sure

## Some native controls in cells also activate the row
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:13 (fromControl)
- scenario: Render an audio element with native controls in a clickable row. A click on its playback controls can be retargeted to the audio element. Neither that element nor its ancestors inside the row match INTERACTIVE, so onRowClick fires along with the playback interaction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: interactive selector omits native media controls
- confidence: likely

## Drag ghosts duplicate live cell controls in the tab order
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:169 (DataGrid)
- scenario: Render focusable inputs or buttons in a reorderable row and begin dragging it. The ghost rerenders the same cell controls in a portal. Its wrapper uses aria-hidden and pointer-events none, which still allow sequential keyboard focus. Tab can land on an invisible-to-assistive-tech copy that disappears at drop.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/DataGridGhost.tsx, packages/ui/src/components/DragGhost/DragGhost.tsx
- size: line
- cause: ghost content remains keyboard-interactive
- confidence: sure

## Column cell classes also alter the header
- where: packages/ui/src/components/DataGrid/DataGridHead.tsx:29 (DataGridHead)
- scenario: Pass a column class that clips body cell text to one line. The grid also applies it to the header, potentially clipping the label or sort indicator. The column prop documents the class as applying to every td.
- evidence: read
- severity: low
- fix:
- size: line
- cause: body-cell class reused for the header
- confidence: sure

## A truncated Unicode row ID crashes a grid with details
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:159 (DataGrid)
- scenario: Use a string ID derived by truncating an imported label at a UTF-16 boundary, leaving a lone surrogate such as '\uD83D'. Passing renderDetail makes encodeURIComponent throw URIError while rendering the row, even while the detail is collapsed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: URI encoder rejects lone UTF-16 surrogates
- confidence: sure

## The mixed control size story cannot commit a width edit
- where: packages/ui/src/components/ControlSize/ControlSize.stories.tsx:29 (Controls)
- scenario: Change Width from 120 to 140 and commit the input in MixedRow or CompactBar. The UnitField is controlled by the fixed value 120 and its change callback discards 140, unlike the other editable fields in the same example.
- evidence: read
- severity: low
- fix:
- size: function
- cause: controlled example discards edits
- confidence: sure

## The selection footer mispluralizes common irregular kind labels
- where: packages/ui/src/components/CommandPalette/selectionSummary.ts:8 (pluralize)
- scenario: An org-chart canvas publishes the singular label 'person' for two selected nodes. The palette shows '2 persons selected' instead of the ordinary '2 people selected'. A chart canvas that labels each axis 'axis' gets the ungrammatical '2 axises selected'.
- evidence: read
- severity: low
- fix:
- size: function
- cause: suffix-only English pluralization
- confidence: sure

## A command from the palette can execute a different scope's action
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:203 (run)
- scenario: Open the root palette while canvas A is active, then programmatically switch to canvas B while it stays open, for example after A closes. If both canvases register the same action ID, the palette still shows A's frozen entry and params. Selecting it triggers that ID in the live scope, invoking B's action with A's params.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CommandPalette/usePaletteItems.ts, packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: design
- cause: snapshot entry invoked by ID through a live scope
- confidence: sure

## A removed palette entry regains highlight when it returns
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:185 (CommandPalette)
- scenario: Arrow to Gamma, then replace the surrounding registry while the palette is open with one containing only Alpha. The highlight falls back to Alpha. Replace the registry again with Alpha and Gamma, without moving the pointer or pressing an arrow, and the highlight jumps to Gamma. Enter can then run a different command because the removed pick was retained.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing picked key falls back without clearing the pick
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
<!-- done: 14 findings, files read: 18 -->
