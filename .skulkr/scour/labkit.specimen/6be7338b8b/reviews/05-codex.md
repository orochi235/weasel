## The toast specimen overrides the theme's toast timeout
- where: packages/labkit/src/specimen/OverlaysAndFeedback.tsx:55 (OverlaysAndFeedback)
- scenario: Set a short toast lifetime in the kit settings and click Toast in the specimen. The Saved toast stays until dismissed, and repeated clicks enqueue more sticky copies behind the five visible toasts. The theme preview should let the normal toast lifetime take effect.
- evidence: read
- severity: low
- size: line
- cause: explicit sticky lifetime on every preview toast
- confidence: sure

## Specimen columns overflow narrow preview panes
- where: packages/labkit/src/specimen/Specimen.less:31 (.lk-specimen__grid)
- scenario: Embed the specimen in a theme preview with 240 pixels of inner width. The grid still allocates a 260-pixel track, and the three fixed-width plots also need 260 pixels. The preview should fit its available width so controls remain reachable without horizontal scrolling.
- evidence: read
- severity: medium
- fix: packages/labkit/src/specimen/EditorsAndPlots.tsx
- size: design
- cause: fixed track minimum and fixed plot widths
- confidence: sure

## Range and Pair thumbs share indistinguishable accessible names
- where: packages/labkit/src/specimen/SliderCells.tsx:10 (SliderCells)
- scenario: Tab through either two-thumb slider with a screen reader. Both thumbs inherit the same name from the field or the slider, so the bounds are distinguished only by their current values and become indistinguishable when they meet. Each thumb should identify the bound it edits.
- evidence: read
- severity: low
- size: function
- cause: missing per-thumb labels
- confidence: sure

## The tool chrome resize handle moves against the pointer in RTL
- where: packages/labkit/src/specimen/ToolChrome.tsx:47 (ToolChrome)
- scenario: Render the specimen under dir="rtl" and drag the handle right from its starting position. The flex row puts the pane on the left, so pulling its right edge right should widen it. The unconditional invert subtracts the positive horizontal delta, shrinking the pane and moving its edge left.
- evidence: read
- severity: medium
- size: function
- cause: resize polarity ignores the flex row's writing direction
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

<!-- done: 4 findings, files read: 18 -->
