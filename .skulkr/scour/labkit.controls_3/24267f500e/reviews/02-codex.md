## Aliases to action groups and static text render as unwired controls
- where: packages/labkit/src/controls/ControlRow.tsx:115 (ControlRow)
- scenario: An alias to an `actions` leaf resolves successfully, then jumps straight to LeafRow, which only special-cases singular actions and has no field for the group. The same route loses a label or rule target. The row should draw its target through the same built-in dispatch as a direct row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: alias resolution bypasses built-in row dispatch
- confidence: sure

## An edit from a canceled dialog can land in a reopened dialog
- where: packages/labkit/src/controls/DraftDialogRow.tsx:37 (DraftDialogRow)
- scenario: A custom dialog body retains its draft setter while awaiting a file read. Cancel the dialog, reopen it, and let the first read finish. The previous setter sees the shared open flag set to true and inserts the canceled session's result into the new draft. Done can then save it. A setter from the canceled opening should remain invalid.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: open flag shared across draft sessions
- confidence: sure

## Disabled curve rows drop the reason supplied by the leaf
- where: packages/labkit/src/controls/CurveRow.tsx:33 (CurveRow)
- scenario: A curve whose disable condition fails has a disabledReason on its resolved leaf. The row and field receive only the disabled boolean, so the row cannot explain why editing is unavailable and the plot cannot use the focusable held state for controls with a reason.
- evidence: read
- severity: low
- fix:
- size: line
- cause: disabled reason omitted from the curve wrapper
- confidence: sure

## Matrix cells drop the sibling values that an encoding needs
- where: packages/labkit/src/controls/MatrixCell.tsx:63 (MatrixCell)
- scenario: Use an encoded enum whose display option depends on a sibling setting. The closed cell calls encoding.read with undefined siblings, while the popover supplies the actual sibling object. The cell can show the wrong option or throw. An encoded boolean also writes without siblings when its switch is clicked.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/MatrixRow.tsx, packages/labkit/src/controls/MatrixSlot.tsx
- size: function
- cause: incomplete field state in the closed cell
- confidence: sure

## Matrix switches and swatches write read-only values
- where: packages/labkit/src/controls/MatrixCell.tsx:78 (MatrixCell)
- scenario: Put a readout boolean or a readout color with a nonempty default in a matrix. prefFieldProps marks it readOnly, but the switch still flips or the native picker still writes a new color. The cell should display the value without offering a write.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inline controls ignore field readOnly
- confidence: sure

## Matrix enum editors ignore custom renderers and dialogs
- where: packages/labkit/src/controls/MatrixEditor.tsx:62 (MatrixEditor)
- scenario: Give an enum a schema .dialog or .render and open its matrix cell. The built-in enum branch returns before ControlRow can choose that renderer, so the stock options write directly and close the popover. A custom dialog's draft and commit transformation never run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: enum shortcut precedes custom renderer dispatch
- confidence: sure

## Boolean and color matrix cells ignore the row summary
- where: packages/labkit/src/controls/MatrixCell.tsx:123 (MatrixCell)
- scenario: Supply a summary that shows “Enabled” or “Disabled” for a boolean matrix row. MatrixRow passes it into MatrixCell, but the switch branch skips it. The same happens for colors, including a summary declared on the leaf's dialog. The documented summary override should be rendered for those kinds.
- evidence: read
- severity: low
- fix:
- size: function
- cause: summary applied only in the generic button branch
- confidence: sure

## An alias's own dialog is skipped
- where: packages/labkit/src/controls/ControlRow.tsx:111 (ControlRow)
- scenario: Define `f.alias('size').dialog(body)` alongside a plain number named `size`. The alias's dialog counts as a custom row in drawsOwn, but the alias dispatch only checks path renderers. It resolves to the number and draws the number's ordinary row without calling body. The alias's declared dialog should appear at that row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: alias dispatch ignores the dialog tier of renderer selection
- confidence: sure

## An alias to an external action loses its pressed state
- where: packages/labkit/src/controls/ControlRow.tsx:185 (ActionRow)
- scenario: Draw a layout over an external schema and alias an action whose activeIf is true there. The target resolves, but ActionRow asks isRowActive for the target path in the layout's own schema, which has only the alias. The button stays unpressed even though the resolved external action is active.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active lookup uses the layout schema instead of the resolved alias targets
- confidence: sure

## An open non-enum matrix editor can keep using a replaced schema leaf
- where: packages/labkit/src/controls/MatrixEditor.tsx:78 (MatrixEditor)
- scenario: Open a number cell with a maximum of 10, then rerender the matrix with a new schema at the same path whose maximum is 100. ControlMatrix refreshes open.cell, but MatrixEditor passes open.leaf from the click snapshot to ControlRow. The still-open editor clamps 50 to 10 until reopened.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback editor uses the captured node instead of the live node
- confidence: sure

## Files read

packages/labkit/src/controls/ControlPanelHeading.stories.tsx
packages/labkit/src/controls/ControlPanelMotif.stories.tsx
packages/labkit/src/controls/ControlRow.tsx
packages/labkit/src/controls/CurveRow.tsx
packages/labkit/src/controls/DraftDialogRow.tsx
packages/labkit/src/controls/MatrixCell.tsx
packages/labkit/src/controls/MatrixEditor.tsx
packages/labkit/src/controls/MatrixHeads.tsx

<!-- done: 10 findings, files read: 8 -->
