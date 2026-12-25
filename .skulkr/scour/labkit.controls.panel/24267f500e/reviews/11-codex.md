## Reordering matrix columns leaves the open editor using the old fallback column
- where: packages/labkit/src/controls/ControlMatrix.tsx:128 (ControlMatrix)
- scenario: Open a text setting in the second column, then reorder the columns from the parent so that the edited column becomes first. The cell remains in the grid and its target is refreshed, but the editor retains the old `first` flag and still offers Inherit. Clicking it writes AUTO into the fallback column, whose cells are documented to never inherit.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlMatrix.tsx
- size: function
- cause: open-cell metadata captured at click time
- confidence: sure

## A control panel's last grid track can exceed the available width
- where: packages/labkit/src/controls/ControlPanel.less:12 (.lk-control-panel)
- scenario: Resize a panel's content area below 6rem, for example a narrow split pane with a 90px content area at a 16px root font size. Auto-fill creates one track, but its minimum is still 96px. The panel's grid extends past its container instead of fitting the single column to the available width.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/ControlPanel.less
- size: line
- cause: track minimum lacks a container-width cap
- confidence: sure

## A matrix editor can stay open when its controlled panel folds
- where: packages/labkit/src/controls/ControlMatrix.tsx:175 (ControlMatrix)
- scenario: Open a text cell editor, then have the parent set the matrix's controlled `collapsed` prop to true, for example when applying a saved layout. PropertyPanel hides its body while keeping the body mounted. The cell still passes the row and column checks, so its editor remains open in the overlay portal even though its anchor is hidden and the matrix should show only its title.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlMatrix.tsx
- size: function
- cause: fold state is scoped to the frame and never invalidates the open cell
- confidence: likely

## Untitled panels lose reset buttons for groups merged into the root
- where: packages/labkit/src/controls/ControlPanel.tsx:322 (PanelBody)
- scenario: Render a resettable group that merges its rows into the root panel and change one of its values. With a title the reset appears in the root actions. With the optional title omitted, the merged group has no heading of its own and PanelBody supplies no root actions, so the user has no group reset button.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlPanel.tsx
- size: function
- cause: merged group resets depend on the optional panel title
- confidence: sure

## Files read
packages/labkit/src/controls/ControlMatrix.tsx
packages/labkit/src/controls/ControlPanel.less
packages/labkit/src/controls/ControlPanel.stories.tsx
packages/labkit/src/controls/ControlPanel.tsx

<!-- done: 4 findings, files read: 4 -->
