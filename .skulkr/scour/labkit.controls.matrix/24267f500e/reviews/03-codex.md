## An alias skips the built-in row for an action group
- where: packages/labkit/src/controls/ControlRow.tsx:115 (ControlRow)
- scenario: Point an alias at an actions leaf → the alias resolves, then goes straight to LeafRow and falls through to the unwired row. The target itself goes through ActionsLeaf and displays its buttons. The alias should provide the same controls.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: built-in row dispatch happens before alias resolution
- confidence: sure

## An external action alias loses the target's pressed state
- where: packages/labkit/src/controls/ControlRow.tsx:185 (ActionRow)
- scenario: In a layout drawn over another schema, alias an action whose activeIf checks an enabled setting in that schema → the button stays unpressed even when the condition holds. ActionRow asks isRowActive to find the target path in the layout's own group, although the alias resolved the action in the external schema.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active state lookup uses the layout schema for an external target
- confidence: sure

## A dialog body can write into a later opening of the dialog
- where: packages/labkit/src/controls/DraftDialogRow.tsx:37 (DraftDialogRow)
- scenario: Start an asynchronous edit from a custom body, cancel the dialog, reopen it, and then let the first edit resolve through its retained setValue or update callback → open.current is true again, so the previous body's result changes the new draft and can be committed by Done. Cancel should discard writes from the opening it closed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the write guard tracks open state without identifying the dialog session
- confidence: sure

## Encoded matrix cells omit the sibling values their encodings read and write
- where: packages/labkit/src/controls/MatrixCell.tsx:62 (MatrixCell)
- scenario: Use an encoded enum whose read chooses an option using the column group's mode, or an encoded boolean whose write uses a sibling default → the closed cell decodes with undefined siblings, and the direct boolean toggle also encodes with undefined siblings. The enum popover and panel both pass siblingsAt for the target path and can disagree with the closed cell.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/MatrixRow.tsx, packages/labkit/src/controls/MatrixSlot.tsx
- size: function
- cause: inline field construction lacks the target's sibling context
- confidence: sure

## Matrix switches and swatches can write read-only settings
- where: packages/labkit/src/controls/MatrixCell.tsx:78 (MatrixCell)
- scenario: Put an imported PrefBoolean or PrefColor marked readout in a matrix → prefFieldProps marks the field readOnly, but the inline switch and swatch only honor the row's conditional disabled flag. Activating either can write a value that its panel field protects.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inline controls discard field readOnly state
- confidence: sure

## A matrix color with alpha enabled has no opacity editor
- where: packages/labkit/src/controls/MatrixCell.tsx:159 (colorCell)
- scenario: Put f.color('#ff000080').alpha() in a matrix → the nonempty default selects the native RGB picker, which preserves the old alpha byte on every change and has no way to open the row editor. The setting declares an opacity control, so a user should be able to change 50% opacity from the matrix as they can from the panel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the native swatch path treats alpha as a value to preserve only
- confidence: sure

## Boolean and color cells silently drop a matrix row's summary
- where: packages/labkit/src/controls/MatrixCell.tsx:123 (MatrixCell)
- scenario: Give a color matrix row a summary that names the current color, or a boolean row a summary that says Enabled or Muted → the callback is only evaluated in the generic button branch, so neither row displays the reading its summary prop specifies.
- evidence: read
- severity: low
- fix:
- size: function
- cause: summaries are rendered only by the generic cell branch
- confidence: sure

## Matrix cell buttons hide their current value from screen readers
- where: packages/labkit/src/controls/MatrixCell.tsx:115 (MatrixCell)
- scenario: Tab to a numeric matrix cell showing 12 px or to an enum cell showing Round → aria-label replaces the button's contents with the column and row name, and no accessible description exposes the displayed value. A keyboard screen-reader user must open each cell to learn the value that the matrix displays for comparison.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit accessible name overrides the only text containing the value
- confidence: sure

## A matrix enum popover bypasses the leaf's custom renderer or dialog
- where: packages/labkit/src/controls/MatrixEditor.tsx:62 (MatrixEditor)
- scenario: Add .dialog(...) or .render(...) to an enum in a matrix → the cell opens a built-in enum control and selecting an option immediately writes and closes, skipping the declared editor and any dialog commit callback. The same leaf in the panel uses the custom editor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: built-in enum dispatch runs before checking for a custom row
- confidence: sure

## An open matrix editor can keep a replaced schema leaf
- where: packages/labkit/src/controls/MatrixEditor.tsx:44 (MatrixEditor)
- scenario: Open a number cell and replace the schema prop with a string leaf at the same path while the popover is open → ControlMatrix refreshes open.cell but retains open.leaf from the click. MatrixEditor checks the new target for its enum branch, then gives the old number leaf to ControlRow, so the popover can offer a numeric write into the new string setting.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlMatrix.tsx
- size: line
- cause: fallback editor reads the leaf captured when opening
- confidence: sure

## A dialog registered on an alias never opens
- where: packages/labkit/src/controls/ControlRow.tsx:77 (ControlRow)
- scenario: Put a .dialog(...) on an alias of a number → drawsOwn recognizes the dialog at the alias path, but the alias dispatch only checks explicit renderers. It resolves the alias and renders at the target path, so the alias's dialog body and summary are skipped.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the alias override check omits the resolved dialog map
- confidence: sure

## Inline matrix controls bypass custom boolean and color editors
- where: packages/labkit/src/controls/MatrixCell.tsx:78 (MatrixCell)
- scenario: Give a boolean a .dialog(...) that collects confirmation before committing, or a nonclearable color a .render(...) that restricts choices to a palette → clicking its matrix cell flips the value or opens the native picker directly. The declared editor never runs, so these writes bypass the confirmation or palette restrictions.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/MatrixRow.tsx, packages/labkit/src/controls/MatrixSlot.tsx
- size: function
- cause: inline editor selection only considers the built-in kind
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

<!-- done: 12 findings, files read: 8 -->
