## A palette mounted open misses actions registered by the same mount
- where: packages/ui/src/components/CommandPalette/usePaletteItems.ts:35 (usePaletteItems)
- scenario: Mount an ActionsProvider with a child registering an immediate action via useAction and a CommandPalette whose initial open prop is true. The state initializer reads the empty registry during render, useAction registers in a passive effect, and the same registry identity leaves the palette empty until it is closed and reopened. The first opening should show the actions registered by that mount.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial snapshot precedes registration effects
- confidence: sure

## A command runs on press even when the user cancels the click
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:144 (PaletteRow)
- scenario: Press the primary button on Delete and move off the option before releasing to cancel. The palette closes and queues Delete on the initial press. It should run only on completed activation. A click synthesized by assistive technology without a mouse press also fails to activate the option.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: command activation bound to mousedown
- confidence: sure

## Replacing the registry can resurrect a discarded highlight
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:185 (CommandPalette)
- scenario: Highlight Beta with the keyboard, then replace the open palette's registry with one containing Alpha and Gamma. The highlight falls back to Alpha. Replace that registry with one containing Alpha and Beta again and the highlight jumps to Beta without input. The fallback should persist until the user picks another entry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: absent picked key survives the fallback
- confidence: sure

## Toggling an explicit control size remounts the controls
- where: packages/ui/src/components/ControlSize/ControlSize.tsx:46 (withControlSize)
- scenario: Type in an uncontrolled Input inside a Bar whose size is inherited, then set the Bar's size to sm. The helper replaces the existing BarLine at its tree position with a ControlSizeScope wrapping a new BarLine. The input loses its edited value and focus. Changing size should preserve both.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: conditional provider changes subtree identity
- confidence: sure

## The size story discards edits to the Width field
- where: packages/ui/src/components/ControlSize/ControlSize.stories.tsx:29 (Controls)
- scenario: Change Width from 120 to 150 and commit in the mixed row or compact bar story. The editable UnitField receives a fixed value and a no-op change handler, so the commit never changes its controlled value. The example should either keep the edit or present the field as read-only.
- evidence: read
- severity: low
- fix:
- size: function
- cause: controlled field has no state update
- confidence: sure

## A read-only scope still lets CycleButton change its value
- where: packages/ui/src/components/CycleButton/CycleButton.tsx:75 (CycleButtonInner)
- scenario: Wrap a theme CycleButton in a ReadOnly scope, or put it in a read-only DataGrid cell, and activate it. The underlying Button opts into read-only handling only when pressed is supplied. A normal CycleButton supplies no pressed prop, so its handler still calls onChange and switches the theme.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Button/Button.tsx
- size: function
- cause: value-changing cycle rendered as a plain action button
- confidence: sure

## Disabling a grid mid-drag still lets the drop reorder rows
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:112 (DataGrid)
- scenario: Start dragging a row, let a pending save set disabled or readOnly, then release over another row. The handles reject new presses, but the existing pointer session still calls the live onReorder callback and changes the order. A held grid must refuse the drop as well.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hold gates drag start only
- confidence: sure

## Clicking a control in a portaled cell popup also activates its row
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:19 (fromControl)
- scenario: Render a select with a React-portaled listbox in an activatable row. Click an option in the popup. React bubbles the click through its row, but the row does not contain the popup option in the DOM. The containment check rejects the option as a control, and the row's onRowClick fires as well as the select.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: portaled events treated as clicks on the row
- confidence: sure

## Disabled sort buttons stay focusable without conveying the disabled reason
- where: packages/ui/src/components/DataGrid/DataGridHead.tsx:33 (DataGridHead)
- scenario: Tab to a column heading in a grid with disabled and disabledReason="Loading". The sort button stays in the tab order and is marked aria-disabled, but the reason description is only wired to row focus targets. The sort button should tell the focused user why it is unavailable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sort button omits the hold description
- confidence: sure

## Uncontrolled expansion retains every expanded row ID after removal
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:182 (useExpanded)
- scenario: Keep an inspector grid mounted while replacing its rows with new unique IDs, and expand a row from each result set. Removed IDs stay in own, and every later toggle copies the entire accumulated set. Memory and per-toggle work grow with the lifetime of the grid even when it displays only a few rows.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: expansion state has no cleanup for deleted rows
- confidence: sure

## Building a detail ID can throw for a valid JavaScript row ID
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:159 (DataGrid)
- scenario: Use a row ID derived by slicing external text at a UTF-16 boundary that splits an emoji, then add renderDetail. A lone surrogate is a valid JavaScript string, but encodeURIComponent throws URIError even when the row is collapsed. The table should render and generate a safe detail ID.
- evidence: read
- severity: low
- fix:
- size: line
- cause: URI encoder rejects lone surrogates
- confidence: sure

## A drag preview puts a second copy of the row's controls into the tab order
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:168 (DataGrid)
- scenario: Drag a row containing a focusable input rendered by a column and press Tab while the preview is up. DataGridGhost calls the original cell renderer and renders a second input inside DragGhost. The ghost uses aria-hidden and disables pointer interaction, which still leaves the input reachable by Tab. Only the live row should be keyboard-reachable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/DataGridGhost.tsx
- size: function
- cause: live cell renderers mounted in a non-inert preview
- confidence: sure

## Palette variants with a world point can get the opposite enabled result from trigger
- where: packages/ui/src/components/CommandPalette/usePaletteItems.ts:53 (usePaletteItems)
- scenario: Register an immediate action with a variant whose params contain world: { x: 0, y: 0 }, and whose enabled predicate requires its world-point argument. The palette disables the variant because it passes undefined as the point. Triggering that same variant through the registry supplies params.world and succeeds.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: palette drops the point from variant params
- confidence: sure

## A root palette tests actions with the wrong scope's dependencies
- where: packages/ui/src/components/CommandPalette/usePaletteItems.ts:46 (usePaletteItems)
- scenario: Open a palette at the root while an active child ActionsScope has a separate dep registry and an action enabled only with its selection dependency. Registry listing and triggering follow the active child, but the palette uses the dep registry at its own render location for eligibility and enablement. The row can be disabled even though triggering it through that registry would work.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: function
- cause: palette and registry resolve dependencies from different scopes
- confidence: sure

## The settings dialog can open while the controlled palette is still open
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:227 (CommandPalette)
- scenario: A host delays applying onOpenChange(false) while it saves state. Choose a command with settings. The palette immediately sets settingsOf and mounts an open PrefsDialog while its own open prop is still true, leaving two modal dialogs competing for focus. The settings dialog should wait for the host to close the palette.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: settings dialog mount ignores the controlled open prop
- confidence: sure

## A cell-only column class also styles its header
- where: packages/ui/src/components/DataGrid/DataGridHead.tsx:29 (DataGridHead)
- scenario: Set a column's className to a class that applies a warning color and monospace font to its data cells. The header receives the same class and takes on those styles too, although the property is documented for td cells. A class targeting a column's data should leave its sortable header alone.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cell class copied onto the header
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

<!-- done: 16 findings, files read: 18 -->
