## Palette settings can display values from a different scope than the one they edit
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:189 (CommandPalette)
- scenario: Mount the palette above two canvas scopes and open a selection-dependent action's settings with the second canvas active. The palette checks availability against the active canvas, but its settings hook reads the palette's ambient dep registry. A field can display the parent scope's value or a default, while editing it applies to the active canvas. The form should read the scope it edits.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionSettings/useActionSettings.ts
- size: function
- cause: settings reads bypass active action scope
- confidence: sure

## CycleButton interprets option names as Markdown in its tooltip
- where: packages/ui/src/components/CycleButton/CycleButton.tsx:79 (CycleButtonInner)
- scenario: Supply a custom option named `[Draft]` followed by a URL in parentheses, or `*Draft*` including literal asterisks. The accessible name contains the literal option label, but the tooltip parses the same string as Markdown and changes what it shows. The label should appear verbatim in both places.
- evidence: read
- severity: low
- size: line
- cause: plain label passed to Markdown-rendering tooltip
- confidence: sure

## CycleButton can lose its subject from its accessible name
- where: packages/ui/src/components/CycleButton/CycleButton.tsx:78 (CycleButtonInner)
- scenario: Supply aria-label="Theme" and an aria-labelledby reference to a heading that renders only in the wide layout. In the narrow layout the appended state span is still a valid reference, so the browser uses only "Auto — click for Light" and never falls back to the supplied Theme label. The button should still identify what it switches.
- evidence: read
- severity: low
- size: design
- cause: generated state is an unconditional valid label reference
- confidence: sure

## Grouped reorder sends indices in display order instead of input order
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:138 (DataGrid)
- scenario: Use input rows A1, B1, A2 with groupOf returning A or B. The visible order is A1, A2, B1. Press Alt+Down on the A1 handle to put it after A2. The hook sends gap 2 in visible order, but applying gap 2 to the input rows as documented inserts A1 before A2 and fails to reverse the A rows. The callback needs the input-order gap corresponding to the indicated drop.
- evidence: read
- severity: medium
- size: function
- cause: display gap forwarded without index translation
- confidence: sure

## A drag already in progress can reorder a sorted grid
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:138 (DataGrid)
- scenario: Start a row drag with the pointer, then use the keyboard to sort a header before releasing. The new sort disables the handle, but the existing drag still computes a drop from the now-sorted rows and calls onReorder. Sorting should cancel the pending reorder. A temporary read-only or disabled hold also leaves the drag tracking and allows it to commit if the hold lifts before release.
- evidence: read
- severity: medium
- size: line
- cause: reorder refusal never reaches the drag hook
- confidence: sure

## Press-to-expand rows do not expose their expanded state when focused
- where: packages/ui/src/components/DataGrid/DataGridRow.tsx:91 (DataGridRow)
- scenario: Tab to an expandable row in ClickToExpand and press Space. Focus remains on the row, whose expanded state is only in a data attribute. The separate disclosure has aria-expanded, but the focus target that just toggled the detail does not expose its state. The focus target should announce whether its detail is open.
- evidence: read
- severity: medium
- size: line
- cause: row expansion state only exposed to CSS
- confidence: sure

## Drag ghost can retain column widths from a previous layout
- where: packages/ui/src/components/DataGrid/DataGridGhost.tsx:18 (DataGridGhost)
- scenario: Start dragging in a responsive grid and resize its panel while holding the pointer. The original table relayouts but the body DOM element is unchanged, so the ghost keeps the old widths for the rest of the drag. If columns are added or removed mid-drag, the stale count can also produce the wrong number of leading blank cells. The ghost should match the current column layout.
- evidence: read
- severity: low
- size: function
- cause: width snapshot keyed only by body identity
- confidence: sure

## Drag ghost duplicates explicit IDs in cell content
- where: packages/ui/src/components/DataGrid/DataGridGhost.tsx:36 (DataGridGhost)
- scenario: Render a labelled input in a cell with its id set from the row id. Dragging that row mounts a second input with the same id through cellOf. The inert ghost still participates in document ID lookup, so labels and ID-based code can resolve the inert copy if the portal precedes the table. The ghost should preserve the uniqueness of the live cell IDs.
- evidence: read
- severity: low
- size: design
- cause: visual copy remounts live cell markup in the document
- confidence: sure

## Row-group headings are marked as column-group headings
- where: packages/ui/src/components/DataGrid/DataGrid.tsx:172 (DataGrid)
- scenario: Use groupOf for "Active" and "Archived" rows. Both headings render as scope="colgroup" in a shared tbody with no corresponding column groups. The markup associates headings along the wrong axis and does not identify the rows belonging to each category for assistive technology. The headings should identify their row groups.
- evidence: read
- severity: low
- size: design
- cause: column-group scope used for row grouping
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
<!-- done: 9 findings, files read: 19 -->
