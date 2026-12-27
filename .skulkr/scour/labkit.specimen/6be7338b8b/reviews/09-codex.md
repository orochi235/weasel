## Text style history retains every toggle for the lifetime of the specimen
- where: packages/labkit/src/specimen/ButtonsAndToggles.tsx:40 (useStyleHistory)
- scenario: Leave the specimen mounted and repeatedly toggle Bold or Italic. Every toggle appends another snapshot and copies the entire past, so retained memory and the cost of the next toggle grow with the number of interactions. A bounded preview history would keep both costs bounded.
- evidence: read
- severity: low
- size: function
- cause: uncapped snapshot history
- confidence: sure

## The Button specimen presents enabled actions that do nothing
- where: packages/labkit/src/specimen/ButtonsAndToggles.tsx:79 (ButtonsAndToggles)
- scenario: Tab to Save, Cancel, Ghost, or the icon-only Add button in the gallery and activate it. Each is enabled and receives the activation, but none has a handler or produces a result. The specimen promises working controls, and the separately disabled button already demonstrates an unavailable action.
- evidence: read
- severity: low
- size: function
- cause: enabled demo buttons lack handlers
- confidence: sure

## The Callout trigger leaves keyboard focus outside its Escape handler
- where: packages/labkit/src/specimen/OverlaysAndFeedback.tsx:28 (OverlaysAndFeedback)
- scenario: Tab to Callout, press Enter to open it, then press Escape without tabbing again. The non-modal Callout leaves focus on the trigger, its underlying Popover has keyboard dismissal disabled, and its own Escape handler is inside the portaled content. Escape never reaches that handler, so the callout stays open.
- evidence: read
- severity: medium
- size: function
- cause: programmatic trigger has no dismissal handling at the focused element
- confidence: sure

## Undo and Redo mark the saved trial state as unsaved when revisited
- where: packages/labkit/src/specimen/LabChrome.tsx:60 (useTrialEdits)
- scenario: Save the initial one-edit trial, Undo to zero edits, then Redo. Redo restores the exact state that Save stored, but the readout says “1 edit, unsaved” and enables Save again. Saving the zero-edit state and returning to it through Undo gives the same incorrect status.
- evidence: read
- severity: low
- size: function
- cause: dirty flag records navigation instead of the saved history position
- confidence: sure

## The preferences demo requires horizontal scrolling inside a normal specimen cell
- where: packages/labkit/src/specimen/PrefsCell.tsx:57 (PrefsCell)
- scenario: Open the gallery in a host where the responsive grid produces 260px tracks. The PrefsForm uses its default columns layout, and its single Canvas column has a fixed 300px flex basis plus the scroller's end padding. The right side of the fields extends outside the visible form and requires horizontal scrolling. The form has a list layout for a single pane.
- evidence: read
- severity: low
- size: line
- cause: fixed-width form layout in a narrower responsive cell
- confidence: sure

## The resize specimen can make its pane wider than the box
- where: packages/labkit/src/specimen/ToolChrome.tsx:96 (ToolChrome)
- scenario: Use the 240px-wide host already exercised by Specimen.browser.test.tsx and grow the pane to its allowed 220px size with the resize handle. The specimen's outer padding leaves less than 220px for the entire box. The pane cannot shrink, so the box clips the pane, and the main area collapses to its padding. The handle should limit the pane to the room available in the box.
- evidence: read
- severity: low
- fix: packages/labkit/src/specimen/Specimen.less
- size: function
- cause: fixed resize maximum ignores container width
- confidence: sure

## The resize value excludes the pane's padding on standalone mounts
- where: packages/labkit/src/specimen/Specimen.less:80 (.lk-specimen__pane)
- scenario: Render Specimen outside an lk-root, as Specimen.browser.test.tsx does. The pane reports 160px and the separator's value is 160, but the pane uses content-box sizing, so the measured pane includes 160px plus both side paddings. Under lk-root the same value measures 160px because of that wrapper's descendant reset.
- evidence: read
- severity: low
- size: line
- cause: pane width depends on an enclosing box-sizing reset
- confidence: likely

## Standalone specimen toasts from separate instances cover each other
- where: packages/labkit/src/specimen/OverlaysAndFeedback.tsx:67 (OverlaysAndFeedback)
- scenario: Mount two specimens on a page without an OverlayPortalProvider and press Toast in each. Each local queue retains its own sticky Saved toast, but both regions use the same fixed bottom-right viewport placement. The regions overlap and the upper toast covers the other toast's dismiss control until it is closed. Both previews should remain independently visible and dismissible.
- evidence: read
- severity: low
- size: function
- cause: independent sticky queues share a viewport corner
- confidence: sure

## Files read

packages/labkit/src/specimen/ButtonsAndToggles.tsx
packages/labkit/src/specimen/Cell.tsx
packages/labkit/src/specimen/Dot.tsx
packages/labkit/src/specimen/EditorsAndPlots.tsx
packages/labkit/src/specimen/FieldsAndPickers.tsx
packages/labkit/src/specimen/LabChrome.tsx
packages/labkit/src/specimen/ListsAndData.tsx
packages/labkit/src/specimen/OverlaysAndFeedback.tsx
packages/labkit/src/specimen/PanelsAndRows.tsx
packages/labkit/src/specimen/PrefsCell.tsx
packages/labkit/src/specimen/Section.tsx
packages/labkit/src/specimen/ShapePanelCell.tsx
packages/labkit/src/specimen/SliderCells.tsx
packages/labkit/src/specimen/Specimen.less
packages/labkit/src/specimen/Specimen.stories.tsx
packages/labkit/src/specimen/Specimen.tsx
packages/labkit/src/specimen/ToolChrome.tsx
packages/labkit/src/specimen/alignItems.tsx
packages/labkit/src/specimen/focusHandoff.ts

<!-- done: 8 findings, files read: 19 -->
