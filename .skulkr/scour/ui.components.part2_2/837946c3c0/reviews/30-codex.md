## A disabled palette row cannot recover while the palette stays open
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:208 (run)
- scenario: Open the palette while a command is unavailable, then let its dependency become ready asynchronously without registering or unregistering an action. Selecting the command with the arrows and pressing Enter keeps rejecting it on the old snapshot, before the live admission check can see that it is ready.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CommandPalette/usePaletteItems.ts
- size: design
- cause: cached disabled state blocks live admission and dependency changes do not refresh the cache
- confidence: sure

## Pluralizing all-caps selection labels introduces mixed case
- where: packages/ui/src/components/CommandPalette/selectionSummary.ts:18 (pluralWord)
- scenario: A scene that reports a kind label “TEXT BOX” displays “1 TEXT BOX selected” for one object and “2 TEXT BOXes selected” for two. The plural should preserve the label's capitalization as “TEXT BOXES”.
- evidence: read
- severity: low
- size: line
- cause: lowercase suffixes and title-case-only irregular handling
- confidence: sure

## CycleButton loses focus when its external label starts or stops resolving
- where: packages/ui/src/components/CycleButton/CycleButton.tsx:92 (CycleButtonInner)
- scenario: Focus a CycleButton whose aria-labelledby points at a label displayed conditionally. Removing or adding that label switches between a bare ValueButton and a fragment containing the button plus another child. React remounts the button and keyboard focus is lost when only its accessible name should change.
- evidence: read
- severity: medium
- size: function
- cause: conditional fragment changes the button's reconciliation position
- confidence: sure

## A disclosure labeled “Show details” can ask to close
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:124 (DataGridRow)
- scenario: Supply rowExpandable returning true and start a row expanded while its asynchronously loaded detail is still null. The disclosure says “Show details” and asks for open=true when clicked, but the grid ignores that boolean and removes the id from the expanded set. When the detail loads it stays closed. Pressing the row with pressExpands also removes the id while its description says “Show details”.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx
- size: function
- cause: visible expansion controls blindly invert stored expansion
- confidence: sure

## Removing and restoring onReorder can revive a drag from before it was removed
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:150 (DataGrid)
- scenario: Start dragging a row, remove onReorder while allowing the same table to stay mounted, then restore the prop before releasing the pointer. The grid hides the handle and ghost during the interruption but never sets the hook's refusal flag. The old press can display its drop preview again and call the restored callback at release.
- evidence: read
- severity: medium
- size: line
- cause: reorder availability is omitted from mid-press cancellation
- confidence: likely

## The palette offers an ongoing settings command that has no dispatcher to run it
- where: packages/ui/src/components/CommandPalette/usePaletteItems.ts:109 (enabledNow)
- scenario: Put the palette under an ActionsProvider with an ongoing action that has settings and no enabled rule, before mounting any dispatcher. The palette marks the action available and opens its settings. Editing a field calls registry.begin, whose admission requires a dispatcher, so the edit silently does nothing. The row should refuse the command while no dispatcher can start it.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: design
- cause: palette admission omits a prerequisite of registry.begin
- confidence: sure

## Clicking a shadow-DOM cell control also activates its row
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:15 (fromControl)
- scenario: Render a web component in a cell that holds a native button in an open shadow root and has no role or tabindex on its host. Clicking the internal button fires its own handler and then reaches the row with the host as its retargeted event target. The row sees no control in closest() and calls onRowClick or toggles pressExpands even though the native button owns the click.
- evidence: read
- severity: medium
- size: function
- cause: control detection starts at the retargeted host instead of the composed event origin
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

<!-- done: 7 findings, files read: 19 -->
