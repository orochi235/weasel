## An untitled panel can hide the only reset for a merged root group
- where: packages/labkit/src/controls/ControlPanel.tsx:322 (PanelBody)
- scenario: Render a resettable root child group that merges into the panel's rows and omit the panel title → the settings draw but the reset collected by rootActions is never rendered. The same group gets its reset as soon as the caller supplies a title.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reset rendering gated on a panel title
- confidence: sure

## A panel narrower than one minimum column overflows
- where: packages/labkit/src/controls/ControlPanel.less:10 (.lk-control-panel)
- scenario: Put a default panel in an 80px content area with a 16px root font, such as a sidebar during resize → auto-fill falls back to one track but that track still has a 96px minimum. The one-column layout should fit the available width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: column minimum is never capped at container width
- confidence: sure

## An open matrix editor keeps the old fallback column after a reorder
- where: packages/labkit/src/controls/ControlMatrix.tsx:128 (ControlMatrix)
- scenario: Open an editable cell in the second column, then reorder the supplied columns so that column becomes first while the editor stays open → the grid treats it as the fallback, but the editor still offers Inherit and can write AUTO to the fallback. The editor should use the same current column order as the grid.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editor retains the column's first flag from opening
- confidence: sure

## Folding a controlled matrix leaves its cell editor open
- where: packages/labkit/src/controls/ControlMatrix.tsx:126 (ControlMatrix)
- scenario: Open a cell editor, then have the parent set collapsed to true → the table becomes hidden while its still-mounted editor remains open in a portal and can write settings. Folding should dismiss the editor along with the table.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editor lifetime ignores enclosing fold state
- confidence: likely

## The custom-control story allows edits while the panel is held
- where: packages/labkit/src/controls/ControlPanel.stories.tsx:146 (CustomControl)
- scenario: Render CustomControl with disabled or readOnly set via its panel args → native Offset inputs remain editable and call setValue even while the built-in controls respect the hold. The example renderer should honor the panel's access state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: native inputs ignore the renderer's control access
- confidence: sure

## Clearing an Offset input immediately writes zero in the custom-control story
- where: packages/labkit/src/controls/ControlPanel.stories.tsx:153 (CustomControl)
- scenario: Clear either Offset input to type a replacement → Number('') commits zero and the controlled input immediately draws 0, so the user cannot leave the field empty while editing. The input should keep the empty draft until there is a number to commit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: empty draft coerced to zero on change
- confidence: sure

## Files read
packages/labkit/src/controls/ControlMatrix.tsx
packages/labkit/src/controls/ControlPanel.less
packages/labkit/src/controls/ControlPanel.stories.tsx
packages/labkit/src/controls/ControlPanel.tsx
<!-- done: 6 findings, files read: 4 -->
