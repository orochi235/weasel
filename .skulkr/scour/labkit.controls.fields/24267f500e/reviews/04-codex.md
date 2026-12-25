## Group reset offers to reset an alias target it will skip
- where: packages/labkit/src/controls/ResetGroup.tsx:21 (ResetGroup), packages/labkit/src/controls/labSource.ts:108 (createLabConfigSource)
- scenario: A resettable presentation group contains an alias to a changed setting outside the group. sourceIsAtReset sees the alias target's reset write and enables the button. Clicking it filters out that same write because the target path lies outside the group, leaving the setting and the enabled button as they were.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ResetGroup.tsx, packages/labkit/src/controls/labSource.ts
- size: design
- cause: reset availability and execution use different write sets
- confidence: sure

## The open matrix editor uses the old inheritance position after a column reorder
- where: packages/labkit/src/controls/MatrixPopover.tsx:96 (MatrixDialog), packages/labkit/src/controls/MatrixRow.tsx:75 (MatrixRow)
- scenario: Open an editor in a pinned second column with inheritance enabled, then reorder the supplied columns so it becomes first while the editor stays open. The matrix refreshes only the open cell's target. The editor still offers Inherit and can write AUTO to the new first column, while closing and reopening the editor removes the action.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlMatrix.tsx
- size: function
- cause: open state keeps a snapshot of the column's inheritance position
- confidence: sure

## Draft dialog bodies can reset the live setting before Done
- where: packages/labkit/src/controls/inDialog.tsx:166 (inDialog)
- scenario: A custom dialog body exposes the supplied LeafContext.reset on a modified setting. Press Reset in the dialog and then Cancel. The inherited reset callback writes the panel's live config and the change survives Cancel. Writes through the inherited LeafContext.source also bypass the dialog draft.
- evidence: read
- severity: medium
- size: design
- cause: dialog overrides direct writers but retains live reset and source
- confidence: sure

## Pinning through the lab config source writes an encoded option into storage
- where: packages/labkit/src/controls/labSource.ts:96 (createLabConfigSource)
- scenario: For a boolean encoding like the one in ResetGroup.test.tsx that reads the stored string italic as true, pin an auto value of italic using source.setAuto(path, false). The source passes true to setRowAuto, which stores that boolean. The encoding then reads it as false, so pinning changes the value the user sees.
- evidence: read
- severity: medium
- size: line
- cause: pin receives decoded display value instead of stored value
- confidence: sure

## A matrix alias to a field picker shows the raw path until opened
- where: packages/labkit/src/controls/MatrixRow.tsx:77 (MatrixRow), packages/labkit/src/controls/MatrixSlot.tsx:54 (MatrixSlot)
- scenario: A matrix aliases a field-reference setting in its over schema, and that setting names another field in over. The closed cell builds its option list from the matrix schema and falls back to the raw path. The popover uses the over schema and shows the named option's label for the same value.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/MatrixRow.tsx, packages/labkit/src/controls/MatrixSlot.tsx
- size: function
- cause: alias cell does not supply its target schema's field choices
- confidence: sure

## A dialog draft keeps the original value's unset flag
- where: packages/labkit/src/controls/inDialog.tsx:166 (inDialog)
- scenario: A custom dialog for an initially empty setting uses the supplied unset flag to display its empty state. Enter a value through setValue. The body receives the new draft as value and each, but unset remains true, so the editor still presents an empty state until the value is committed.
- evidence: read
- severity: medium
- size: line
- cause: draft value replaces the reading without recomputing unset
- confidence: sure

## Dialog updates lose the sibling values available in row updates
- where: packages/labkit/src/controls/inDialog.tsx:171 (inDialog)
- scenario: A renderer uses update to derive a value from a sibling, such as choosing the next width from the adjacent height. The renderer works inline, where labRowContext supplies siblings. Wrap it with inDialog and the same updater receives undefined for siblings, so it uses its fallback or produces an incorrect draft.
- evidence: read
- severity: medium
- size: function
- cause: draft updater only forwards the previous value
- confidence: sure

## Resetting several paths creates several undo steps
- where: packages/labkit/src/controls/labSource.ts:104 (createLabConfigSource)
- scenario: Call source.reset(['type.size', 'type.italic']) with both values changed and a setConfig callback that records one undo step per write. It records two steps. Undo once and only one setting comes back, even though PrefsSource.reset specifies one step for the whole request.
- evidence: read
- severity: medium
- size: design
- cause: each requested path is planned and written independently
- confidence: sure

## A slider rendered as a paired input follows the slider's draft policy
- where: packages/labkit/src/controls/fields.tsx:180 (BareControl)
- scenario: Set lab number inputs to settle and leave sliders live. Supply draftConfig and pair a slider leaf with a second number. labField assigns onInput using the slider policy before BareControl turns it into a typed input, so typing there sends intermediate drafts despite the settle policy for number inputs.
- evidence: read
- severity: medium
- size: function
- cause: the control kind changes after commit policy selection
- confidence: sure

## A lab source misses the over schema already carried by its resolved schema
- where: packages/labkit/src/controls/labSource.ts:64 (createLabConfigSource)
- scenario: Use the resolved alias schema in ControlPanel.over.test.tsx to create a source, leaving the optional input.over out. The panel's condition helpers still consult resolved.over. The source's value reads and resets cannot find view.spacing there, so they lose its default and cannot reset it.
- evidence: read
- severity: medium
- size: line
- cause: source lookup ignores resolved.over when no explicit override is supplied
- confidence: sure

## Files read

packages/labkit/src/controls/MatrixPopover.tsx
packages/labkit/src/controls/MatrixRow.tsx
packages/labkit/src/controls/MatrixSlot.tsx
packages/labkit/src/controls/PanelEditing.stories.tsx
packages/labkit/src/controls/ResetGroup.tsx
packages/labkit/src/controls/bareState.tsx
packages/labkit/src/controls/controlPack.ts
packages/labkit/src/controls/fieldChoices.ts
packages/labkit/src/controls/fields.tsx
packages/labkit/src/controls/inDialog.tsx
packages/labkit/src/controls/index.ts
packages/labkit/src/controls/labSource.ts

<!-- done: 10 findings, files read: 12 -->
