## Resizing a PlotView can discard its chart edits
- where: packages/plot/src/PlotView.tsx:54 (Inner)
- scenario: Mount a chart with a stable data prop and omit the optional onChange. Drag a bar to change its value, then change the view width. PlotView passes the original prop and the new size to usePlotPropsSync, whose prop effect redraws the original data at the new width. A size-only update should lay out the edited spec at the new width.
- evidence: read
- severity: medium
- fix: packages/plot/src/plotViewSync.ts
- size: function
- cause: drawing changes share the external spec replacement path
- confidence: sure

## Axis room reserves space for absent ticks and labels
- where: packages/plot/src/axes.ts:57 (axisRoom)
- scenario: Lay out a categorical axis using bandScale with an empty domain, as can happen when a chart is cleared. axisMarks emits only the axis rule if there is no title, but axisRoom still consumes 9 pixels for ticks and label spacing. With a title it starts the title 13 pixels away even though nothing lies between the rule and title. The axis should reserve space for the elements it draws.
- evidence: read
- severity: low
- fix: packages/plot/src/axes.ts
- size: function
- cause: unconditional tick and label spacing
- confidence: sure

## Chart titles can extend beyond both sides of the canvas
- where: packages/plot/src/chartTitle.ts:17 (chartTitle)
- scenario: Give a 240-pixel-wide PlotView a report title that measures 340 pixels at the theme font. chartTitle centers its full-width text box at x=120, so the canvas cuts off 50 pixels on each side. Resizing to a narrow pane or editing a short title into a longer one should still leave readable title text within the chart.
- evidence: read
- severity: medium
- fix: packages/plot/src/chartTitle.ts
- size: function
- cause: title width is never constrained to the available chart width
- confidence: sure

## withTitle can return a title outside its declared type
- where: packages/plot/src/chartTitle.ts:27 (withTitle)
- scenario: A caller with a typed report template `{ id: string; title?: 'Sales' | 'Costs' }` can call withTitle(template, 'Revenue'). The constraint accepts this optional title, and the return type still promises only Sales or Costs when present, but the returned object contains Revenue. The setter should reject the incompatible text or return a type that reflects the widened title.
- evidence: read
- severity: low
- fix: packages/plot/src/chartTitle.ts
- size: design
- cause: cast preserves a narrower title type after replacement
- confidence: sure

## Files read

packages/plot/src/PlotView.tsx
packages/plot/src/axes.ts
packages/plot/src/chartTitle.ts

<!-- done: 4 findings, files read: 3 -->
