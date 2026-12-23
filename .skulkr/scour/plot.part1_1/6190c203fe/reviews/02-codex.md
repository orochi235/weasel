## PlotView's text editor can open offset from the title
- where: packages/plot/src/PlotView.tsx:70 (Inner)
- scenario: Mount the README's PlotView in an ordinary static page with the browser's default body margin and double-click its title → the canvas editor resolves the canvas's offset parent to the body and subtracts the body's client origin, while the absolute overlay it appends there is positioned against the initial containing block. The editor is shifted by the body margin instead of replacing the title at its painted position. PlotView's wrapper should supply the positioned containing block required by the editor.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: static editor host
- confidence: sure

## Axis labels are painted over their neighbors when categories are close
- where: packages/plot/src/axes.ts:79 (axisMarks)
- scenario: Render a 400 px XY chart with 12 monthly categories spelled out → the band scale returns every category tick, each label is centered in its band, and month names wider than the roughly 28 px between ticks overlap and become unreadable. The label layout should keep displayed names legible while preserving the tick positions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: label placement ignores along-axis extents
- confidence: sure

## A tickless untitled axis reserves space for absent ticks and labels
- where: packages/plot/src/axes.ts:57 (axisRoom)
- scenario: Render an empty XY series with no supplied categories or category title → the category band scale yields no ticks and axisMarks draws only the rule, but axisRoom still removes 9 px from the plot for a nonexistent tick and label gap. The layout should reserve only the rule's reach in this state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional tick and label allowance
- confidence: sure

## Long titles are clipped in narrow charts
- where: packages/plot/src/chartTitle.ts:18 (chartTitle)
- scenario: Render a 240 px PlotView with a title such as "Quarterly revenue by distribution channel and region" whose measured width exceeds 240 px → chartTitle centers the full-width mark and gives the chart only one line of vertical room, so the canvas clips both ends. Title layout should fit the text to the box and reserve the resulting height.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: width is used only for centering
- confidence: sure

## withTitle promises to preserve a narrower title type after replacing it
- where: packages/plot/src/chartTitle.ts:27 (withTitle)
- scenario: Use the exported helper with a chart preset typed as PieData & { title?: 'Sales' } and set its title to 'Revenue' → the optional-property check accepts the preset and the return type still promises 'Sales' when the actual title is 'Revenue'. The type must widen the resulting title or reject this input.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unchecked return cast preserves the input title type
- confidence: sure

## Files read

packages/plot/src/PlotView.tsx
packages/plot/src/axes.ts
packages/plot/src/chartTitle.ts

<!-- done: 5 findings, files read: 3 -->
