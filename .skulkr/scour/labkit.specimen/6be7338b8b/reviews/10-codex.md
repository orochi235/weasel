## Returning to the saved trial revision still shows it as unsaved
- where: packages/labkit/src/specimen/LabChrome.tsx:60 (useTrialEdits)
- scenario: Save the initial one-edit trial, then press Undo and Redo. Redo returns to the revision just saved, but the readout says “1 edit, unsaved” and enables Save again. Saving the zero-edit revision and then redoing and undoing produces the same discrepancy. The existing test at cells.test.tsx:156 encodes the false dirty state.
- evidence: read
- severity: low
- fix: packages/labkit/src/specimen/cells.test.tsx
- size: function
- cause: Save records a flag instead of the saved revision
- confidence: sure

## Text-style history retains every edit for the lifetime of the page
- where: packages/labkit/src/specimen/ButtonsAndToggles.tsx:40 (useStyleHistory)
- scenario: Keep the theme preview open and repeatedly toggle Bold or Italic. Each activation retains a snapshot and copies the entire undo array. Both retained memory and the cost of the next edit keep growing with ordinary use. A bounded history would keep the preview's memory and edit costs bounded.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: unbounded undo stack
- confidence: sure

## Enabled Save, Cancel and Add buttons in the button specimen do nothing
- where: packages/labkit/src/specimen/ButtonsAndToggles.tsx:79 (ButtonsAndToggles)
- scenario: Tab to Save, Cancel or Add in the Button cell and activate it. Each presents an enabled action, but none has a handler, so keyboard and pointer activation have no result. The specimen promises controls in a working state.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: enabled action examples lack callbacks
- confidence: sure

## The Callout button cannot close its own callout or announce its expanded state
- where: packages/labkit/src/specimen/OverlaysAndFeedback.tsx:28 (OverlaysAndFeedback)
- scenario: Open the callout and activate Callout again. The handler sets true again, and the nonmodal outside-press handler explicitly excludes the trigger ref, so the callout stays open. The button also exposes the same accessibility state before and after activation. The documented CalloutTrigger composition provides toggle behavior and exposes the open state.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: a positional anchor is used without overlay trigger behavior
- confidence: sure

## The resize example clips both panes at supported narrow widths
- where: packages/labkit/src/specimen/ToolChrome.tsx:97 (ToolChrome)
- scenario: In the 240px host used by Specimen.browser.test.tsx, standard specimen padding leaves a 208px cell. Drag the separator to its 220px maximum. The end pane has a fixed 220px width, the separator has a fixed 4px width, the main pane keeps its padding, and the box hides overflow. The main content clips and the end pane extends beyond the box while the control reports that the size fits its allowed range.
- evidence: read
- severity: low
- fix: packages/labkit/src/specimen/Specimen.less
- size: function
- cause: fixed resize bounds ignore the available width
- confidence: sure

## The timeline can overlap the following section when switched to graph mode
- where: packages/labkit/src/specimen/Specimen.less:87 (.lk-specimen__timeline)
- scenario: Switch the specimen timeline to Graph. Its two lanes each require at least 72px, before the ruler, transport row, borders or selected-key inspector. The 180px wrapper reserves space but leaves the Timeline root at its intrinsic height, so it can extend into the following Lab chrome section. A constrained flex wrapper would let the timeline's lane area scroll inside the allotted height.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: fixed-height wrapper does not constrain the Timeline root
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

<!-- done: 6 findings, files read: 19 -->
