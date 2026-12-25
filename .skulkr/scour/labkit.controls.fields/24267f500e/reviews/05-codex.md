## A group reset stays enabled after clicking it when only an alias target differs from default
- where: packages/labkit/src/controls/ResetGroup.tsx:21 (ResetGroup)
- scenario: Put an alias to view.grid in a resettable Play group and change view.grid from its default. The heading enables Reset Play because the reset plan includes view.grid, but clicking it performs no write because the lab source discards planned writes outside play. The reset should restore the target that enabled the button.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/labSource.ts
- size: function
- cause: group reset filters out alias targets after checking the unfiltered plan
- confidence: sure

## A dialog body can write through its source and keep the change after Cancel
- where: packages/labkit/src/controls/inDialog.tsx:168 (inDialog)
- scenario: An editor uses the supplied ctx.source.write(ctx.path, next) to change its setting, or calls the supplied ctx.reset to restore it. Close with Cancel. The change already reached the panel and survives Cancel, although Done is supposed to commit the draft.
- evidence: read
- severity: medium
- size: design
- cause: draft context retains live source and reset callback
- confidence: sure

## A dialog updater loses the sibling values supplied by the panel
- where: packages/labkit/src/controls/inDialog.tsx:172 (inDialog)
- scenario: A renderer computes a new spacing from its sibling width using ctx.update((prev, siblings) => siblings?.width ?? prev). As a row it uses width. Wrapped in inDialog, the same updater receives undefined for siblings and preserves the old spacing even after Done.
- evidence: read
- severity: medium
- size: function
- cause: dialog updater forwards only the previous value
- confidence: sure

## Resetting two paths through the lab source creates two undo steps
- where: packages/labkit/src/controls/labSource.ts:104 (createLabConfigSource)
- scenario: With edited width and height, call source.reset(['width', 'height']) using a setConfig that records an undo entry per call, as the PanelEditing story does. It records two writes and undo restores only height first. PrefsSource.reset specifies one step for the whole reset.
- evidence: read
- severity: medium
- size: function
- cause: reset writes separately for each requested path
- confidence: sure

## The lab source ignores the overlay already attached to the resolved schema
- where: packages/labkit/src/controls/labSource.ts:67 (createLabConfigSource)
- scenario: Resolve a schema with an external view.tint number defaulting to 1, then create a source with that resolved schema and config containing view.tint = 5, without repeating the overlay argument. source.reset(['view.tint']) does nothing. The same resolved schema works in ControlPanel, which falls back to resolved.over, and passing the overlay again to the source makes reset work.
- evidence: read
- severity: low
- size: line
- cause: source looks up leaves and reset plans only in the separately supplied overlay
- confidence: sure

## Pinning an encoded auto setting through the source stores the decoded option
- where: packages/labkit/src/controls/labSource.ts:96 (createLabConfigSource)
- scenario: An auto boolean uses the italic encoding from ResetGroup.test.tsx, where the stored string 'italic' reads as true. When the resolved stored value is 'italic', source.setAuto(path, false) passes true to the panel's setRowAuto, which stores it directly. The next encoding read returns false. Pinning through the built-in row instead preserves the stored string and keeps the setting on.
- evidence: read
- severity: medium
- size: function
- cause: pinning uses the decoded source reading for a stored-value writer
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
