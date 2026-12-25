## Reordering columns leaves the open editor's inheritance controls stale
- where: packages/labkit/src/controls/ControlMatrix.tsx:128 (ControlMatrix)
- scenario: Open a numeric editor in the second column of an inheriting matrix, then move that column to the first position through a props update. The row treats it as the fallback, but the open editor retains the captured first flag and still offers Inherit. It can write AUTO to the fallback, whose cells are documented to never inherit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: open cell refreshes its target alone
- confidence: sure

## Folding a matrix can leave its cell editor open
- where: packages/labkit/src/controls/ControlMatrix.tsx:125 (ControlMatrix)
- scenario: Open a cell editor in a controlled collapsible matrix and have the owner fold it. The cell is still in the rows and columns and passes its schema visibility check. PropertyPanel hides the body while keeping it mounted, so the portaled editor remains open against a hidden trigger instead of closing with the matrix.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editor visibility omits panel fold state
- confidence: likely

## Untitled panels lose the reset for root fragment groups
- where: packages/labkit/src/controls/ControlPanel.tsx:322 (PanelBody)
- scenario: Put a resettable fragment group directly in a panel and change one of its settings. The fragment draws its controls without its own heading. With no panel title the root reset actions never render, so there is no group reset. Supplying a panel title exposes the same group's reset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: merged group resets depend on the optional title
- confidence: sure

## One-up packing still puts color rows side by side
- where: packages/labkit/src/controls/ControlPanel.tsx:73 (ControlPanelProps)
- scenario: Pass pack="one-up" with two adjacent color leaves, such as the Presentation story's Tint and Grid, at a width that fits two columns. gridOf selects auto-color and both leaves share a line. The public prop description says each row gets its own line. The internal ControlPack contract explicitly keeps the color exception, so the prop description should say so.
- evidence: read
- severity: low
- fix:
- size: line
- cause: public packing description omits the color exception
- confidence: sure

## The single-column grid overflows a container narrower than its column minimum
- where: packages/labkit/src/controls/ControlPanel.less:12 (.lk-control-panel)
- scenario: Give a panel in a resizable sidebar 88px of content width with a 16px root font size. Auto-fill falls back to one track but that track still has a 96px minimum, so the grid extends beyond the sidebar instead of fitting the single column.
- evidence: read
- severity: low
- fix:
- size: line
- cause: track minimum is not capped at the available width
- confidence: sure

## The vector renderer story gives its coordinate inputs no distinct accessible names
- where: packages/labkit/src/controls/ControlPanel.stories.tsx:149 (CustomControl)
- scenario: Tab through the two numeric inputs in Offset with a screen reader. The only caption is the shared Offset row label, and neither input supplies a name for its coordinate. A user cannot identify X and Y by their accessible names.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared row caption without individual input labels
- confidence: sure

## Files read

packages/labkit/src/controls/ControlMatrix.tsx
packages/labkit/src/controls/ControlPanel.less
packages/labkit/src/controls/ControlPanel.stories.tsx
packages/labkit/src/controls/ControlPanel.tsx

<!-- done: 6 findings, files read: 4 -->
