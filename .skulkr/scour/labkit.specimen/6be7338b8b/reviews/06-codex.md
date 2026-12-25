## The Shapes disclosure has no content to expand
- where: packages/labkit/src/specimen/ButtonsAndToggles.tsx:112 (ButtonsAndToggles)
- scenario: Activate Shapes → the glyph and announced expanded state change, but no Shapes region opens or closes. Disclosure delegates rendering the controlled panel to its caller.
- evidence: read
- severity: low
- fix: packages/labkit/src/specimen/ButtonsAndToggles.tsx
- size: function
- cause: missing controlled content
- confidence: sure

## The Add trial menu discards both choices
- where: packages/labkit/src/specimen/ButtonsAndToggles.tsx:106 (ButtonsAndToggles)
- scenario: Choose Sine wave or Annotate → the selection reaches an empty handler and the specimen gives no indication which action ran. A working example can show the chosen action without creating an actual trial.
- evidence: read
- severity: low
- fix: packages/labkit/src/specimen/ButtonsAndToggles.tsx
- size: function
- cause: empty selection handler
- confidence: sure

## The history buttons never undo or redo a specimen change
- where: packages/labkit/src/specimen/ButtonsAndToggles.tsx:96 (ButtonsAndToggles)
- scenario: Change Text style and activate Undo or Redo → both buttons dispatch empty callbacks, so neither restores a previous state or demonstrates a momentary action with an observable result.
- evidence: read
- severity: low
- fix: packages/labkit/src/specimen/ButtonsAndToggles.tsx
- size: function
- cause: empty momentary actions
- confidence: sure

## Repeated Toast presses retain an unbounded backlog of identical messages
- where: packages/labkit/src/specimen/OverlaysAndFeedback.tsx:55 (OverlaysAndFeedback)
- scenario: Press Toast six times without dismissing any messages → the first Saved message becomes hidden, then reappears when a visible one is dismissed. Each press adds another non-expiring record without an ID. The queue limits visible messages to five and retains the rest indefinitely.
- evidence: read
- severity: low
- fix: packages/labkit/src/specimen/OverlaysAndFeedback.tsx
- size: line
- cause: non-expiring duplicate toasts
- confidence: sure

## The tool buttons advertise keys that never select a tool
- where: packages/labkit/src/specimen/ToolChrome.tsx:23 (ToolChrome)
- scenario: Hover Rect to see R, then press R while the standalone specimen has focus → Select stays active. The shortcut prop displays the key and ActionButton invokes the supplied handler on activation. The specimen supplies no R binding.
- evidence: read
- severity: low
- fix: packages/labkit/src/specimen/ToolChrome.tsx
- size: line
- cause: shortcut label without a binding
- confidence: sure

## Bold and Italic in the ToolOptionsBar have no interaction
- where: packages/labkit/src/specimen/ToolChrome.tsx:32 (ToolChrome)
- scenario: Activate Bold or Italic in the Text options → neither changes state nor exposes whether it is pressed, so the options bar example cannot demonstrate changing a tool option.
- evidence: read
- severity: low
- fix: packages/labkit/src/specimen/ToolChrome.tsx
- size: function
- cause: unbound formatting controls
- confidence: sure

## The specimen grid overflows narrow preview panes
- where: packages/labkit/src/specimen/Specimen.less:31 (.lk-specimen__grid)
- scenario: Render the specimen in a 280 px pane with the default 16 px padding on each side → the available grid width is 248 px but the column is at least 260 px. The section spills into the surrounding pane. The fixed-width plot examples also need to respect the available width when the column shrinks.
- evidence: read
- severity: medium
- fix: packages/labkit/src/specimen/Specimen.less, packages/labkit/src/specimen/EditorsAndPlots.tsx
- size: function
- cause: fixed minimum column width
- confidence: sure

## The mixed checkbox stays visually mixed after activation
- where: packages/labkit/src/specimen/ButtonsAndToggles.tsx:59 (ButtonsAndToggles)
- scenario: Click Mixed or press Space with it focused → its underlying checked value toggles, but Checkbox reapplies the constant indeterminate flag after every change. The mark and accessible mixed state never resolve to checked or unchecked.
- evidence: read
- severity: low
- fix: packages/labkit/src/specimen/ButtonsAndToggles.tsx
- size: function
- cause: constant indeterminate flag on an interactive example
- confidence: sure

## The curve and point editors have no accessible names to distinguish them
- where: packages/labkit/src/specimen/EditorsAndPlots.tsx:66 (EditorsAndPlots)
- scenario: Navigate the editor groups with assistive technology → the curve editor and point plotter both render groups without names. The neighboring specimen captions are plain spans with no association to either group.
- evidence: read
- severity: low
- fix: packages/labkit/src/specimen/EditorsAndPlots.tsx
- size: line
- cause: omitted editor labels
- confidence: sure

## The lab toolbar's enabled Undo and Save controls do nothing
- where: packages/labkit/src/specimen/LabChrome.tsx:46 (LabChrome)
- scenario: Activate Undo or Save from the My Trial toolbar → each invokes an empty callback, leaving the specimen with no state or feedback that demonstrates the action. Redo already demonstrates an unavailable action through its disabled state.
- evidence: read
- severity: low
- fix: packages/labkit/src/specimen/LabChrome.tsx
- size: function
- cause: enabled controls with empty handlers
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

<!-- done: 10 findings, files read: 18 -->
