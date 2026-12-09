## A disabled UI scope leaves matrix cells interactive
- where: packages/labkit/src/controls/MatrixCell.tsx:76 (MatrixCell)
- scenario: Wrap a matrix in the kit's `<Disabled>` scope while its schema conditions still pass. Its native switch and color input can still write, and its value buttons can still open editors, because the cell uses only the disabled flag derived from the schema. A `<ReadOnly>` scope likewise leaves the inline value editors writable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native cell controls bypass scoped access
- confidence: sure

## Alt-click writes to a read-only matrix value
- where: packages/labkit/src/controls/MatrixCell.tsx:90 (MatrixCell)
- scenario: In an inheriting matrix, Alt-click a pinned `readout: true` switch in the second column. It advertises `aria-readonly`, and a plain click leaves it alone, but Alt-click still sends `AUTO` and replaces its pinned value with inheritance.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/MatrixPopover.tsx
- size: function
- cause: inheritance writes skip the read-only guard
- confidence: sure

## A matrix enum editor drops the leaf's description
- where: packages/labkit/src/controls/MatrixEditor.tsx:66 (MatrixEditor)
- scenario: Open an enum whose description explains what the entire setting does. The ordinary row passes the description to its property row, but the enum popover builds its own field with only the label and options, so the help is absent when editing the setting there.
- evidence: read
- severity: low
- fix:
- size: line
- cause: enum fast path omits row description
- confidence: sure

## An asynchronous draft writer can edit an already disabled dialog
- where: packages/labkit/src/controls/DraftDialogRow.tsx:43 (DraftDialogRow)
- scenario: Start an asynchronous import in a custom dialog body while enabled. Let the row become disabled before the import calls its saved setter. The opening is still live and the setter still sees the earlier enabled flag, so the draft changes while disabled. If the row is enabled again, Done saves that change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draft writer captures disabled state from its render
- confidence: sure

## A delayed first draft update can discard a newer value
- where: packages/labkit/src/controls/DraftDialogRow.tsx:43 (DraftDialogRow)
- scenario: Open an object dialog and start an asynchronous update to one property. Before it finishes, let the host replace another property through external config, while the dialog is still pristine. The dialog shows the replacement, but the pending `update` folds into the old object captured by its callback. Done overwrites the newer property with the old one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: delayed updater captures obsolete base value
- confidence: sure

## The two curve reset controls can restore different curves
- where: packages/labkit/src/controls/CurveRow.tsx:46 (CurveRow)
- scenario: Set the curve default to `[0, 0.25, 1, 0.75]` with step `0.1`, then edit it. The row reset writes the declared default, while the Reset button inside the curve field snaps the default's y coordinates to the step grid before writing. Both controls present themselves as resets for the same value.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/CurveField.tsx
- size: line
- cause: field reset quantizes the declared default
- confidence: sure

## ControlPanel ignores a built-in leaf's block annotation
- where: packages/labkit/src/controls/ControlRow.tsx:321 (LeafRow)
- scenario: Give a built-in text or number leaf `.block()` to draw its control across the full row without a separate label. The panel takes the ordinary labeled field branch and sizes it from the field and panel pack, so the documented block layout is never applied.
- evidence: read
- severity: low
- fix:
- size: function
- cause: built-in row dispatch skips the block flag
- confidence: sure

## A compound readout opens a writable editor
- where: packages/labkit/src/controls/ControlRow.tsx:277 (LeafRow)
- scenario: Use a resolved preference schema with a list of text entries flagged `readout: true`. The row opens an editable list, and Done sends the edited list to `setConfig`. The same annotation on an ordinary scalar is passed to the field as read-only.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/CompoundRow.tsx
- size: function
- cause: compound branch bypasses read-only handling
- confidence: sure

## A disabled matrix cell drops the explanation for its condition
- where: packages/labkit/src/controls/MatrixCell.tsx:111 (MatrixCell)
- scenario: Give a conditional switch a `disabledReason` in its preference schema and make the condition false. The same leaf in the panel can explain why it is disabled, but the matrix renders a natively disabled button with no reason in its tooltip or accessible description. A keyboard user cannot focus it to learn how to enable it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: native cell rendering discards disabledReason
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
<!-- done: 9 findings, files read: 8 -->
