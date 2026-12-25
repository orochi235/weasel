## Pairs mode overflows below the minimum column width
- where: packages/labkit/src/controls/ControlPanel.less:12 (.lk-control-panel)
- scenario: Mount a pairs panel in an 80px split pane at the standard 16px root font size → auto-fill drops to one track, but that track is still at least 96px and overflows its panel. The single track should fit the available width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: track minimum lacks an available-width cap
- confidence: sure

## An open matrix editor keeps its old inheritance role after columns reorder
- where: packages/labkit/src/controls/ControlMatrix.tsx:128 (ControlMatrix)
- scenario: Open an editable cell in the second column, then reorder the columns so that column becomes the fallback. The grid immediately treats it as the first column, but its open editor still offers Inherit and can write AUTO to the fallback. The editor should use the current column order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: open cell snapshots its column role
- confidence: sure

## Folding a matrix body leaves its portaled cell editor open
- where: packages/labkit/src/controls/ControlMatrix.tsx:128 (ControlMatrix)
- scenario: Open a numeric cell editor and have the parent set the matrix's controlled collapsed prop to true. PropertyPanel hides the body and keeps it mounted. The editor remains open because its cell still passes inGrid and visible, and the portaled popover sits outside the hidden body. Folding should dismiss the editor and prevent writes through the hidden cell.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editor lifetime ignores the matrix fold
- confidence: likely

## A null matrix title moves column headers out of the table
- where: packages/labkit/src/controls/ControlMatrix.tsx:146 (ControlMatrix)
- scenario: Render a matrix with title={showTitle ? 'Appearance' : null} and clickable columns while showTitle is false. The table hides its visible header row and the frame takes the headers as actions despite having no title. Without a rendered title, the column headers should stay in the table.
- evidence: read
- severity: low
- fix:
- size: function
- cause: title presence tests undefined instead of rendered content
- confidence: sure

## Root fragment groups lose their reset in an untitled panel
- where: packages/labkit/src/controls/ControlPanel.tsx:322 (PanelBody)
- scenario: Put a resettable group drawn as a fragment at the root and change one of its controls. The fragment only renders its children. The panel exposes its reset solely through title actions, so an untitled panel has no reset even if an appearance prop makes it render a frame.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: merged group reset requires a title at the root
- confidence: sure

## The custom control story allows editing a held panel
- where: packages/labkit/src/controls/ControlPanel.stories.tsx:146 (CustomControl)
- scenario: Set the story's disabled or readOnly panel prop and edit either Offset input. The renderer uses native number inputs without applying the row's access state and calls the custom setter, which writes through to config. The example should honor the same hold as the built-in fields.
- evidence: read
- severity: low
- fix:
- size: function
- cause: custom native inputs ignore control access
- confidence: sure

## Files read

packages/labkit/src/controls/ControlMatrix.tsx
packages/labkit/src/controls/ControlPanel.less
packages/labkit/src/controls/ControlPanel.stories.tsx
packages/labkit/src/controls/ControlPanel.tsx

<!-- done: 6 findings, files read: 4 -->
