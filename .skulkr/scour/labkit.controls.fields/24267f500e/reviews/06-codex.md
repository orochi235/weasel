## A group reset drops writes to aliases outside the group
- where: packages/labkit/src/controls/labSource.ts:108 (createLabConfigSource)
- scenario: Put an alias to a changed `view.grid` inside a resettable `display` group. The reset planner follows the alias, so the heading reset enables, but pressing it drops the `view.grid` write because it lies outside `display`. The aliased checkbox should return to its reset value.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ResetGroup.tsx
- size: function
- cause: reset plan filtered by the group's storage prefix
- confidence: sure

## The config source pins an encoded auto field with its decoded option
- where: packages/labkit/src/controls/labSource.ts:96 (createLabConfigSource)
- scenario: Use the exported config source for an auto encoded picker whose stored object decodes to a string option. Calling `source.setAuto(path, false)` hands the option to the panel's pin writer, which stores it directly. Pinning should keep the resolved stored object so the encoding can read it again.
- evidence: read
- severity: medium
- size: function
- cause: pinning uses the display reading as the stored value
- confidence: sure

## Resetting several paths creates several undo steps
- where: packages/labkit/src/controls/labSource.ts:104 (createLabConfigSource)
- scenario: Call `source.reset(['view.grid', 'view.snap'])` with both settings changed and an undo-recording writer. Each iteration calls the writer separately, so one Undo restores only one setting. The PrefsSource contract specifies one step for the requested paths.
- evidence: read
- severity: medium
- size: function
- cause: reset commits inside the per-path loop
- confidence: sure

## Reset inside a custom dialog survives Cancel
- where: packages/labkit/src/controls/inDialog.tsx:167 (inDialog)
- scenario: Give a custom dialog body a Reset button wired to its context's `reset`. Open the dialog on a changed value, press Reset, and cancel. The inherited callback calls the outer source immediately, so the saved value has already been reset. Reset should affect only the current opening until Done.
- evidence: read
- severity: medium
- size: function
- cause: dialog body inherits the live reset callback
- confidence: sure

## A dialog still reports its opening value's unset status after editing
- where: packages/labkit/src/controls/inDialog.tsx:169 (inDialog)
- scenario: Open a custom dialog on an unset clearable number and call the body's `setValue(5)`. On the next render a body that displays a placeholder when `unset` is true still shows the placeholder, even though its context value is 5. The unset flag should describe the same draft as the value.
- evidence: read
- severity: low
- size: line
- cause: draft value overrides the live value without updating unset
- confidence: sure

## A matrix cell ignores the summary supplied by its alias dialog
- where: packages/labkit/src/controls/MatrixRow.tsx:86 (MatrixRow)
- scenario: Put an alias in a matrix column and attach a custom dialog and summary to the alias, as supported for a panel alias. With no row summary override, the cell uses the target dialog's summary or the built-in value reading. The alias's own dialog summary should be used for the cell that opens that editor.
- evidence: read
- severity: medium
- size: line
- cause: summary lookup uses only the storage path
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

<!-- done: 6 findings, files read: 12 -->
