## An open matrix editor can unpin the new fallback column after a reorder
- where: packages/labkit/src/controls/ControlMatrix.tsx:128 (ControlMatrix)
- scenario: Open an editor in the second column, then update columns to make that column first while keeping its key and row. The editor reloads its target but retains the original first flag, so Inherit can still write AUTO to the new fallback, whose cells should never inherit.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlMatrix.tsx
- size: function
- cause: open cell retains column metadata from the opening render
- confidence: sure

## Collapsing the matrix leaves its portaled cell editor open
- where: packages/labkit/src/controls/ControlMatrix.tsx:126 (ControlMatrix)
- scenario: Open a cell editor in a controlled matrix, then have the parent set collapsed to true. PropertyPanel hides the body without unmounting it, while the matrix still regards the cell as open and renders its popover in the overlay host. The editor should close when the grid folds.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlMatrix.tsx
- size: function
- cause: editor state does not observe the matrix fold
- confidence: likely

## A null title moves matrix headers into a header that has no title
- where: packages/labkit/src/controls/ControlMatrix.tsx:148 (ControlMatrix)
- scenario: Pass title={showTitle ? 'Appearance' : null} and onColumnClick. With showTitle false, the table still uses its hidden lifted header row and moves the interactive headers out of the grid. With an omitted title the headers appear in their columns, as expected for an untitled matrix.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/ControlMatrix.tsx
- size: function
- cause: title presence checks treat null as a title
- confidence: sure

## A merged root group's reset disappears when the panel has no title
- where: packages/labkit/src/controls/ControlPanel.tsx:322 (PanelBody)
- scenario: Put a resettable group that merges into the surrounding rows at the root, change one of its values, and omit the panel title. Its rows remain editable, but the only code that renders its reset is the titled root actions branch. Even an untitled panel already framed for a fold cannot reset the group.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlPanel.tsx, packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: merged reset actions require a titled host
- confidence: sure

## The single-column fallback can overflow a narrow panel
- where: packages/labkit/src/controls/ControlPanel.less:12 (.lk-control-panel)
- scenario: Narrow a resizable panel to 80px of content width at a 16px root font size. Auto-fill falls back to one track, but that track is still at least 96px wide, making full-width rows extend outside the list and potentially clipping trailing controls inside the panel frame. The single track should fit the available width.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/ControlPanel.less
- size: line
- cause: fixed minimum still applies to the single track
- confidence: sure

## The custom vector story exposes two numeric fields without distinct accessible names
- where: packages/labkit/src/controls/ControlPanel.stories.tsx:151 (CustomControl)
- scenario: Tab through the Offset editor with a screen reader. Its two native number inputs have no axis-specific labels, so their announcements do not tell the user which input changes X and which changes Y.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/ControlPanel.stories.tsx
- size: line
- cause: a shared row caption stands in for individual input labels
- confidence: sure

## Files read

packages/labkit/src/controls/ControlMatrix.tsx
packages/labkit/src/controls/ControlPanel.less
packages/labkit/src/controls/ControlPanel.stories.tsx
packages/labkit/src/controls/ControlPanel.tsx

<!-- done: 6 findings, files read: 4 -->
