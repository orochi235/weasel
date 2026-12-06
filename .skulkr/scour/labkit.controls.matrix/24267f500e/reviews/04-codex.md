## Alias rows skip custom renderers declared for the alias
- where: packages/labkit/src/controls/ControlRow.tsx:111 (ControlRow)
- scenario: Give `f.alias('size')` a `.dialog(body)`, or supply a renderer keyed by `alias`. The alias resolves to the size leaf before renderer selection, so its own dialog or kind renderer never runs. The renderer selected for the alias by `drawsOwn` should get the row.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: alias dispatch checks only path renderers
- confidence: sure

## An action aliased from another schema never shows its pressed state
- where: packages/labkit/src/controls/ControlRow.tsx:185 (ActionRow)
- scenario: Use an alias panel over a schema with an action whose `activeIf` reads a true toggle. The alias gets the correct action and target path, but `isRowActive` looks up that path in the alias panel's schema and returns false. The alias should reflect the target action's active state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: action status lookup uses the panel schema instead of the target schema
- confidence: sure

## Conditional fields of an external compound alias stay frozen while editing the draft
- where: packages/labkit/src/controls/ControlRow.tsx:115 (ControlRow)
- scenario: Alias an external object with a boolean `enabled` and a field whose `showIf` depends on that boolean. Open the alias's dialog and change the boolean. The alias is resolved against committed config before the dialog opens and passes cached condition results through `inside`. The newly enabled field stays hidden until the draft is saved and the dialog is reopened. It should appear as soon as the boolean changes in the draft.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/CompoundRow.tsx
- size: function
- cause: external alias conditions close over committed config
- confidence: sure

## A canceled dialog's delayed write can enter the next draft
- where: packages/labkit/src/controls/DraftDialogRow.tsx:37 (DraftDialogRow)
- scenario: A custom dialog body starts an async selection and retains its draft setter. Cancel, reopen the same row, and let the first selection resolve. Its old setter sees `open.current === true` and writes the canceled result into the new session, which Done can then save. A setter from the canceled session should stay invalid.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draft setters check a shared open flag with no session identity
- confidence: sure

## An open draft can still commit after its row becomes disabled
- where: packages/labkit/src/controls/DraftDialogRow.tsx:47 (DraftDialogRow)
- scenario: Open a compound row while its `enableIf` holds, then have a tool or external config update make the condition false. The row remains mounted. DialogRow disables its trigger only, so the existing body still accepts edits and Done writes them while the row is disabled. The row should stop accepting writes while the condition is false.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draft edits and commits ignore the current disabled state
- confidence: sure

## Matrix cells omit sibling values when decoding or writing an encoded setting
- where: packages/labkit/src/controls/MatrixCell.tsx:63 (MatrixCell)
- scenario: Put an encoded boolean or enum in a column group, with an encoding that reads a sibling such as `mode`. The cell decodes against undefined siblings and can show a different value from the panel or enum popover. An inline boolean toggle also encodes against undefined siblings and can store the wrong representation. Both operations should use the object containing the target leaf, including when reached through an alias.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/MatrixRow.tsx, packages/labkit/src/controls/MatrixSlot.tsx
- size: function
- cause: missing siblings in the cell's field state
- confidence: sure

## Boolean and color cells ignore an explicit row summary
- where: packages/labkit/src/controls/MatrixCell.tsx:78 (MatrixCell)
- scenario: Supply a matrix row summary that formats a boolean as “Included” or “Excluded”, or a color as its palette name. Only the generic button branch calls the summary, so the supplied function is never called. The cell should show the requested summary under the same contract as other kinds.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inline branches bypass the summary callback
- confidence: sure

## A nonempty alpha color has no way to change its opacity in the matrix
- where: packages/labkit/src/controls/MatrixCell.tsx:159 (colorCell)
- scenario: Add `f.color('#33669980').alpha()` to a matrix. The cell offers only a native RGB picker, which always copies the original alpha back into the stored value. There is no way to edit that alpha, although the panel's color control exposes it. The matrix should provide access to the opacity control for these settings.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: picker routing checks clearability but ignores alpha editing
- confidence: sure

## Matrix switches and swatches can write readout-only preferences
- where: packages/labkit/src/controls/MatrixCell.tsx:78 (MatrixCell)
- scenario: Use a matrix alias pointing to an external PrefBoolean or PrefColor marked `readout: true`. The field adapter converts the marker to `readOnly`, but the inline cell controls only check `disabled`. Clicking the switch or choosing a color calls the config writer. A readout-only preference should display its value without editing it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native inline controls ignore field readOnly
- confidence: sure

## Matrix enum popovers bypass the leaf's declared dialog or renderer
- where: packages/labkit/src/controls/MatrixEditor.tsx:62 (MatrixEditor)
- scenario: Configure an enum using `.dialog(body, { summary })` with a body that edits and validates a draft. The cell can show the dialog's summary, but opening it always draws the stock enum and selection writes directly. The editor should honor the custom row and its dialog commit behavior.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: built-in edit branches take precedence over custom rendering
- confidence: sure

## A matrix popover can keep the old editor after the schema changes
- where: packages/labkit/src/controls/MatrixEditor.tsx:44 (MatrixEditor)
- scenario: Open a numeric cell, then replace the resolved schema and config so the same visible path is a string leaf. The matrix refreshes the live cell target but retains the original opening snapshot in `open.leaf`. The generic editor passes that stale number leaf to ControlRow, so the popover still offers a numeric input and can write a number into the string setting. It should use the current schema node or close.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fallback editor reads the opening snapshot instead of the live node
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

<!-- done: 11 findings, files read: 8 -->
