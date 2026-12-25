## Repeated Toast presses build a backlog of identical sticky notifications
- where: packages/labkit/src/specimen/OverlaysAndFeedback.tsx:55 (OverlaysAndFeedback)
- scenario: Press Toast six times without dismissing anything. The five visible Saved notifications hide an older duplicate that returns on dismissal. Continued presses grow the hidden queue indefinitely while the specimen stays mounted. Replaying the same demonstration should replace its previous notification or let the old one expire.
- evidence: read
- severity: low
- size: line
- cause: sticky toasts use a fresh queue entry on every press
- confidence: sure

## Specimen grid overflows its container below 260 pixels of content width
- where: packages/labkit/src/specimen/Specimen.less:31 (.lk-specimen__grid)
- scenario: Mount the public Specimen in a 240 px wide theme preview. Every section still lays out at least one 260 px track, even after the preview padding reduces available width. The sections extend beyond the preview and controls can be clipped by the host. The sections should fit the preview width.
- evidence: read
- severity: medium
- size: function
- cause: unconditional grid track minimum and fixed-width specimens
- confidence: sure

## The Add trial menu discards both choices
- where: packages/labkit/src/specimen/ButtonsAndToggles.tsx:106 (ButtonsAndToggles)
- scenario: Open Add trial and choose Sine wave or Annotate. The menu closes and the specimen discards the chosen value through an empty handler. The demo should show which action was invoked so the two choices have an observable result.
- evidence: read
- severity: low
- size: function
- cause: empty menu action callback
- confidence: sure

## The Shapes disclosure expands without revealing a section
- where: packages/labkit/src/specimen/ButtonsAndToggles.tsx:112 (ButtonsAndToggles)
- scenario: Activate the Shapes disclosure. The plus or minus and the announced expanded state change, but there is no Shapes content to reveal or hide. Expanding should reveal the content that the button names.
- evidence: read
- severity: low
- size: function
- cause: open state drives only the disclosure button
- confidence: sure

## Both keyboard-focusable curve editors lack accessible names
- where: packages/labkit/src/specimen/EditorsAndPlots.tsx:66 (EditorsAndPlots)
- scenario: Tab into the curve editor and then the point plotter with a screen reader. Both SVGs are focusable groups without an accessible name. Their separate Cell captions have no labeling relationship to the SVGs. Focus should identify which editor is active.
- evidence: read
- severity: medium
- size: line
- cause: omitted accessible names on both CurveEditor instances
- confidence: sure

## The BandEditor announces different names from the labels it displays
- where: packages/labkit/src/specimen/EditorsAndPlots.tsx:100 (EditorsAndPlots)
- scenario: Focus Radial or Name plate in the band editor. The button's accessible name starts with Band 1 or Band 2, so a voice command using the displayed name cannot target it by that name. The accessible name should start with the visible label and still include the range.
- evidence: read
- severity: medium
- size: line
- cause: renderBand supplies the visible text without the corresponding bandLabel
- confidence: sure

## The tool palette advertises shortcuts that do not select its tools
- where: packages/labkit/src/specimen/ToolChrome.tsx:23 (ToolChrome)
- scenario: In the Everything story, Select starts active. Press R as printed on the Rect button. The active tool remains Select because the shortcut prop only draws the hint and the selection setter runs only on button activation. The printed shortcut should select Rect.
- evidence: read
- severity: low
- size: function
- cause: display-only shortcut hints without bindings
- confidence: sure

## Canceling or restarting the specimen job drops keyboard focus
- where: packages/labkit/src/specimen/LabChrome.tsx:56 (LabChrome)
- scenario: Tab to the job's Cancel button and activate it. JobProgress unmounts the focused button and no focus moves to the newly displayed Start job button. Activating Start job also unmounts its focused button without handing focus to Cancel. The replacement control should receive focus when the keyboard user activates either action.
- evidence: read
- severity: low
- size: function
- cause: conditional replacement of the activated button without focus transfer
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

<!-- done: 8 findings, files read: 18 -->
