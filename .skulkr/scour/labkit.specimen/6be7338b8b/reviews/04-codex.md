## The specimen advertises tool shortcuts that do not activate tools
- where: packages/labkit/src/specimen/ToolChrome.tsx:23 (ToolChrome)
- scenario: Select Rect with the mouse, then press the advertised E shortcut. Rect stays active because ActionButton displays shortcut text and the specimen only changes tools on press.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shortcut labels without bindings
- confidence: sure

## Hiding the sidebar panel removes keyboard focus
- where: packages/labkit/src/specimen/PanelsAndRows.tsx:36 (PanelsAndRows)
- scenario: Tab to Hide panel and activate it. The focused button unmounts, and the newly mounted Show panel button, which is the way to reverse the action, receives no focus. Showing the panel with the keyboard likewise removes the focused Show panel button.
- evidence: read
- severity: low
- fix:
- size: function
- cause: conditional controls without focus transfer
- confidence: sure

## The two curve examples omit their accessible plot names
- where: packages/labkit/src/specimen/EditorsAndPlots.tsx:66 (EditorsAndPlots)
- scenario: Navigate by accessible plot name. The regular curve and point plotter have distinct visible captions, but neither caption labels the plot and neither CurveEditor passes aria-label to Plot2D. Both examples lose their distinct names.
- evidence: read
- severity: low
- fix:
- size: line
- cause: visual captions are not associated with plots
- confidence: sure

## The resize handle moves against the pointer in RTL
- where: packages/labkit/src/specimen/ToolChrome.tsx:47 (ToolChrome)
- scenario: Render the specimen in an RTL document. The flex row puts the resizable pane to the left of the separator. Drag the separator left from its initial 160 px size. The unconditional invert grows the left pane, moving the separator right while the pointer moves left.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed drag sign for a direction-sensitive flex row
- confidence: sure

## The specimen's portal marker loses to an enclosing portal provider
- where: packages/labkit/src/specimen/Specimen.tsx:20 (Specimen)
- scenario: Render a specimen with locally overridden theme tokens inside an OverlayPortalProvider whose container is outside the specimen. Open the Preferences dialog. The provider's explicit target wins over the marker and the dialog resolves tokens outside the preview, despite the specimen's documented local portal behavior.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ancestor portal assignment takes precedence over the DOM marker
- confidence: sure

## Canceling or restarting the demo job drops keyboard focus
- where: packages/labkit/src/specimen/LabChrome.tsx:56 (LabChrome)
- scenario: Tab to Cancel and activate it. JobProgress unmounts the focused button and renders Start job without transferring focus. Activating Start job similarly removes the focused button without moving focus to the returned Cancel control.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focus lost when job state swaps controls
- confidence: sure

## The specimen grid overflows a narrow preview
- where: packages/labkit/src/specimen/Specimen.less:31 (.lk-specimen__grid)
- scenario: Embed the theme preview in a pane whose content area is narrower than 260 px. The grid forces a 260 px minimum track and spills controls past the available width. The plot examples also request a fixed 260 px width.
- evidence: read
- severity: low
- fix: packages/labkit/src/specimen/EditorsAndPlots.tsx
- size: function
- cause: fixed pixel minimum and fixed plot widths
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
<!-- done: 7 findings, files read: 18 -->
