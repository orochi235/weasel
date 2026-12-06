## Pressing a palette row runs its command before the user can cancel the click
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:144 (PaletteRow)
- scenario: Press the left mouse button on a delete command, drag off the row, and release → the command has already run on mouse-down, even though the user canceled the click by releasing elsewhere.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: activation on mouse-down
- confidence: sure

## The palette checks action availability in a different scope from the one that runs it
- where: packages/ui/src/components/CommandPalette/usePaletteItems.ts:45 (usePaletteItems)
- scenario: Mount a palette at the workspace root and focus a nested actions scope with its own selection deps. Open the palette for an action that requires a selection when only the focused scope has one → the palette lists actions from the focused registry leaf but checks the root's empty selection, so it disables a command the registry would accept. With the selections reversed it can offer the command and close without executing it.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/ActionsProvider.tsx
- size: function
- cause: ambient deps for a focused registry snapshot
- confidence: sure

## Adding or removing a container size resets the controls it contains
- where: packages/ui/src/components/ControlSize/ControlSize.tsx:46 (withControlSize)
- scenario: Type into an uncontrolled Input inside a Bar with no explicit size. Set the Bar's size to "sm" → React replaces the original child tree with a new provider subtree, discarding the typed value and focus. Removing the explicit size remounts it again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: conditional provider changes subtree identity
- confidence: sure

## The Width field in the control-size stories discards edits
- where: packages/ui/src/components/ControlSize/ControlSize.stories.tsx:29 (Controls)
- scenario: Replace the Width field's 120 with 140 and commit → the story's no-op change handler keeps the controlled value at 120, while the other editable fields in the same example retain changes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed controlled value and no-op change handler
- confidence: sure

## A custom label element hides the cycle button's current and next options from assistive technology
- where: packages/ui/src/components/CycleButton/CycleButton.tsx:73 (CycleButtonInner)
- scenario: Pass the supported aria-labelledby prop pointing at external text "Theme", with Auto current and Light next → the accessible name is just "Theme" because aria-labelledby takes precedence over the generated aria-label, although the tooltip still gives the current and next options.
- evidence: read
- severity: low
- fix:
- size: function
- cause: externally referenced label overrides generated state text
- confidence: sure

## A drag can reorder a grid after it becomes disabled or read-only
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:112 (DataGrid)
- scenario: Start dragging a row, then let an async permission update make the grid read-only or disabled before releasing over another row → the existing pointer session still calls onReorder because only the handle is gated. The grid should reject the reorder once held.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: active drag commit bypasses the current hold
- confidence: sure

## Clicking a portalled cell control also activates its originating row
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:19 (fromControl)
- scenario: Render a dialog trigger in a cell and let it open a React portal. Click a button inside that dialog → the click bubbles up the React tree to the row, while the row's DOM contains check rejects the portalled button. The grid invokes onRowClick even though the user clicked inside the dialog.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: out-of-row DOM targets treated as row clicks
- confidence: sure

## Holding Enter or Space repeatedly activates the row
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:81 (DataGridRow)
- scenario: Focus a row in the ClickToExpand story and hold Space slightly past the keyboard repeat delay → successive keydown events toggle the detail open and closed, so the final result depends on repeat timing. One held key should activate the row once.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: no repeat guard on keyboard activation
- confidence: sure

## A malformed UTF-16 row ID crashes a grid with details
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:159 (DataGrid)
- scenario: A row ID sourced from imported JSON contains an unpaired surrogate, such as "\ud800". Set renderDetail and render the grid → encodeURIComponent throws URIError while rendering, even for a collapsed row. Arbitrary string IDs should remain usable as row keys.
- evidence: read
- severity: low
- fix:
- size: line
- cause: URI encoding assumes well-formed UTF-16
- confidence: sure

## A cell-only CSS class also changes the column header
- where: packages/ui/src/components/DataGrid/DataGridHead.tsx:29 (DataGridHead)
- scenario: Give a sortable column a class that sets pointer-events: none to suppress interactions in its cells → the sort button also stops responding to a mouse because the class is applied to the header and pointer-events inherits. The column option documents the class as belonging to td cells.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cell class reused on the header
- confidence: sure

## A read-only cycle button still changes its value
- where: packages/ui/src/components/CycleButton/CycleButton.tsx:75 (CycleButtonInner)
- scenario: Render a CycleButton with readOnly and multiple options, then click it → onChange receives the next value. Forwarding readOnly to Button does not hold this control because Button treats it as an action unless pressed is supplied. The cycle button changes a controlled value and exposes readOnly in its props.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: value-changing control uses action-button hold semantics
- confidence: sure

## The palette drops a variant's world point when checking whether it can run
- where: packages/ui/src/components/CommandPalette/usePaletteItems.ts:53 (usePaletteItems)
- scenario: Register an immediate action with a variant whose params include a world point and whose enabled predicate checks its second argument for that point. The palette marks the variant disabled because it passes undefined for the point, while registry.trigger derives and supplies the point from the same params.
- evidence: read
- severity: low
- fix:
- size: line
- cause: availability check omits world point from variant params
- confidence: sure

## The settings dialog can open before the host has closed the command palette
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:227 (CommandPalette)
- scenario: Use a controlled host whose close callback defers changing open until a transition finishes. Activate an action with settings → the settings dialog opens immediately while the palette still has open=true. The settings dialog should wait until the host has closed the palette.
- evidence: read
- severity: low
- fix:
- size: line
- cause: settings modal ignores controlled palette visibility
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

<!-- done: 13 findings, files read: 18 -->
