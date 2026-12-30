## A disabled command stays unreachable after it becomes available while the palette is open

- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:209 (run)
- scenario: Open the palette with Undo disabled, then add an undoable change through the host while leaving the palette open and the action registrations intact. The row stays disabled, a click never reaches run, and Enter returns before the live admission check. The now-available command should be runnable without reopening the palette.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CommandPalette/usePaletteItems.ts
- size: function
- cause: only registry changes and live refusals invalidate enabled state
- confidence: sure

## The cycle button drops its external accessible name when that label is empty

- where: packages/ui/src/components/CycleButton/CycleButton.tsx:60 (CycleButtonInner)
- scenario: A theme switch has `aria-label="Theme"` and `aria-labelledby` pointing to a label element whose localized text has yet to load. The element exists, so the button appends its hidden state to the reference list. The accessible name is then only “Auto — click for Light” and loses “Theme”, even though the provided fallback names the setting.
- evidence: read
- severity: low
- fix: packages/ui/src/useNativeLabel.ts
- size: function
- cause: ID existence is treated as a usable name
- confidence: likely

## Removing and restoring the reorder callback lets an old drag commit

- where: packages/ui/src/components/DataGrid/DataGrid.tsx:150 (DataGrid)
- scenario: Begin dragging a row, then have the host remove `onReorder` while reordering is unavailable and restore it before pointer-up. The handle and ghost disappear during that interval, but the table's captured gesture survives because the refusal sent to the hook depends only on hold and sort. The release can move the row via the restored callback. Removing the reorder feature should cancel that press.
- evidence: read
- severity: medium
- size: line
- cause: callback availability is absent from the drag refusal
- confidence: sure

## The drag ghost can show a deleted row until the pointer is released

- where: packages/ui/src/components/DataGrid/DataGridGhost.tsx:28 (DataGridGhost)
- scenario: Drag a row while the host removes it from the supplied rows, for example when a live inspector's underlying entry disappears. The reorder hook declines to drop the absent id, but its drag state retains the id and the copy effect never reruns when the rows change. The original disappears while the ghost still displays it under the pointer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx
- size: function
- cause: ghost lifetime ignores whether its source row exists
- confidence: sure

## The drag ghost keeps the table's previous width after a resize

- where: packages/ui/src/components/DataGrid/DataGridGhost.tsx:32 (DataGridGhost)
- scenario: Start a drag in a wide inspector grid and let a responsive layout narrow the live table while the press is held. The header observer supplies the new, smaller column widths, but the ghost wrapper stays at the original row width captured by the drag hook. The fixed-layout ghost table is styled at 100% of that wrapper and spreads the extra width across its columns, so they no longer match the live header.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/DataGrid.module.css
- size: function
- cause: table percentage width overrides the measured total
- confidence: sure

## The palette restores a highlight after its command was removed

- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:195 (CommandPalette)
- scenario: Highlight a command from a dynamically mounted tool, then unregister that command while the palette is open. The highlight falls back to the first enabled command. If the tool registers the command again before the user navigates, the old stored key takes over and Enter runs the returning command. The fallback should stay in effect after the original pick leaves the list.
- evidence: read
- severity: low
- size: function
- cause: fallback does not clear the missing pick
- confidence: sure

## Selection summaries lose capitalization on uppercase irregular labels

- where: packages/ui/src/components/CommandPalette/selectionSummary.ts:21 (pluralWord)
- scenario: A diagram tool publishes the singular label `VERTEX` and the user selects two vertices. The palette displays “2 Vertices selected” instead of preserving the label's capitalization as “2 VERTICES selected”.
- evidence: read
- severity: low
- size: line
- cause: irregular pluralization preserves only initial capitalization
- confidence: sure

## The active sort header never gets its active foreground color

- where: packages/ui/src/components/DataGrid/DataGrid.module.css:63 (sortActive)
- scenario: Sort the Action column in the DataGrid story. The arrow and sort state update, but the active header remains muted unless hovered. The general header rule at line 38 has higher specificity than `.sortActive` and wins the foreground color.
- evidence: read
- severity: low
- size: line
- cause: the default header selector outranks the active class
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

<!-- done: 8 findings, files read: 19 -->
