## A plain action can share a palette key with another action's variant
- where: packages/ui/src/components/CommandPalette/usePaletteItems.ts:62 (usePaletteItems)
- scenario: Register an immediate action `export` with variant key `pdf`, then register a separate immediate action with id `export:pdf`. Both ids are accepted by the registry. Both palette rows now use `export:pdf` as their key, share the second row's enabled state and tag, and keyboard highlighting resolves either picked row to the first. Both actions need independent rows and state.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/actionItems.ts, packages/ui/src/components/CommandPalette/CommandPalette.tsx
- size: design
- cause: plain ids and variant keys share a namespace
- confidence: sure

## Command settings can display one canvas's values and write to another canvas
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:189 (CommandPalette)
- scenario: Mount the palette above two canvases with different values for a setting backed by a scoped dep. Activate the second canvas and open its command's settings. The palette checks eligibility through the active action scope, but useActionSettings reads values through the palette's ambient dep registry. Its change handler then invokes the active canvas's action, so the form can show a value from a different scope than it edits.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionSettings/useActionSettings.ts
- size: function
- cause: settings reads and action invocation resolve different scopes
- confidence: sure

## A command rejected at invocation still dismisses the palette
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:203 (CommandPalette run)
- scenario: Open the palette with Undo available, then let another editor surface or a collaborative change clear the undo history without changing registrations. The captured enabled state still lets Enter select Undo. The palette closes before trigger rechecks the action and returns false, leaving the user with neither an undo nor an explanation. A refused command should leave the palette available.
- evidence: read
- severity: medium
- size: function
- cause: dismissal precedes the result of live admission
- confidence: sure

## An unresolved external label drops the CycleButton's control name
- where: packages/ui/src/components/CycleButton/CycleButton.tsx:78 (CycleButtonInner)
- scenario: Give a CycleButton `aria-label="Theme"` and `aria-labelledby="theme-heading"` pointing to a heading that is conditional. When the heading is absent, the component still appends its own valid state ID to the reference list. That valid reference takes precedence over the fallback `aria-label`, so the button is announced as “Auto — click for Light” without “Theme”.
- evidence: read
- severity: low
- size: function
- cause: the appended state reference suppresses the fallback name
- confidence: sure

## Grouped reorder reports a target in display order as an input index
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:139 (DataGrid)
- scenario: Pass rows `[a1, b1, a2]` grouped by their letter. The display is `[a1, a2, b1]`. Alt+Down on a1 reports gap 2, after a2 in display order. A caller applying the documented index to its input, as the Reorderable story does, inserts a1 before a2 and can even change which group comes first. The reported target must address the intended gap in the source rows.
- evidence: read
- severity: medium
- size: design
- cause: display indices forwarded as source indices
- confidence: sure

## Sorting during a drag leaves the pending move live
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:138 (DataGrid)
- scenario: Begin an unsorted row drag, then focus and activate a sortable header by keyboard while holding the pointer. Handles now refuse new moves and tell the user to clear the sort, but the pending drag remains live and can call onReorder with an index in the newly sorted list when released. Sorting should refuse the pending move as well.
- evidence: read
- severity: medium
- size: line
- cause: the sort refusal is passed to handles only
- confidence: sure

## A drag can resume after the grid has been held and released
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:138 (DataGrid)
- scenario: Start dragging a row, then have the host set readOnly while the pointer remains down. The existing ghost and insertion marker stay live. If the host clears readOnly before release, the same drag can commit even though the hold interrupted it. The reorder hook has a refusal option that clears the preview and latches refusal for that gesture, but DataGrid never passes its hold to it.
- evidence: read
- severity: medium
- size: line
- cause: the hold gates callbacks and new presses but leaves the running drag active
- confidence: sure

## Visual row groups are exposed as column group headings
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:172 (DataGrid)
- scenario: Group a route table into Tool and Chrome sections. Both headings are in the same tbody and use scope="colgroup", with no corresponding column group. Assistive technology has no row-group association tying a heading to its section's records. The markup should identify the groups of data rows each heading describes.
- evidence: read
- severity: low
- size: design
- cause: row headings marked with a column scope
- confidence: sure

## An enabled outer grid paints hover feedback on disabled nested rows
- where: packages/ui/src/components/DataGrid/DataGrid.module.css:119 (clickable hover selector)
- scenario: Render a disabled DataGrid with onRowClick in an enabled grid's expanded detail. Hover an inner row. The outer grid satisfies the ancestor selector, and the inner row retains the clickable class, so the disabled row still gets the active hover background. The hover rule needs to follow the row's own grid state.
- evidence: read
- severity: low
- size: line
- cause: hover selector crosses nested grid boundaries
- confidence: sure

## A dragged cell's renderer can duplicate live input IDs
- where: packages/ui/src/components/DataGrid/DataGridGhost.tsx:36 (DataGridGhost)
- scenario: Render an editor cell with `<label htmlFor={row.id}>` and `<input id={row.id}>`, then drag that row. The ghost mounts the same renderer and creates a second input with the same ID. Inert and aria-hidden do not remove an ID from DOM lookup, so if the themed portal precedes the table, the live label can resolve to the inert input for the duration of the drag.
- evidence: read
- severity: medium
- size: design
- cause: the preview mounts interactive cell markup again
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
packages/ui/src/components/DataGrid/DataGridGhost.tsx
packages/ui/src/components/DataGrid/DataGridHead.tsx
packages/ui/src/components/DataGrid/DataGridRow.tsx

<!-- done: 10 findings, files read: 19 -->
