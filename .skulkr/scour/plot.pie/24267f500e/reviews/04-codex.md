## Resizing a plot discards the custom measurement used to create it
- where: packages/plot/src/plotScene.ts:150 (replacePlotData)
- scenario: A canvas host builds plotSpecs with a custom font measurer, then calls replacePlotData with the new spec and default options after a resize. The same theme survives, but the title and axes are laid out with textMeasure instead of the host's measurer, so the marks can disagree with a summary registered using the original measurer.
- evidence: read
- severity: medium
- fix: packages/plot/src/plotShape.ts
- size: design
- cause: measurement configuration is local to each call
- confidence: sure

## Redrawing hoists marks over interleaved annotations
- where: packages/plot/src/plotScene.ts:128 (plotMarkOps)
- scenario: Add an annotation above the quadrant background marks and below the point marks as a child of the plot. Editing a point deletes all marks and puts their replacements at the first old mark's index, leaving the annotation above the points and changing which elements it obscures.
- evidence: read
- severity: medium
- fix: packages/plot/src/plotShape.ts
- size: design
- cause: noncontiguous marks are replaced as one block
- confidence: sure

## A dense chart can hide annotations interleaved with its series
- where: packages/plot/src/plotShape.ts:64 (keptChildren)
- scenario: Insert a nonseries annotation between two series marks to layer it with the data. Zoom out past the aggregate threshold and the annotation disappears along with the series because only the prefix, suffix and selected series marks survive. Zooming back in restores it.
- evidence: read
- severity: medium
- fix: packages/plot/src/plotScene.ts
- size: design
- cause: the first and last series marks are treated as bounds of a contiguous series block
- confidence: sure

## Quadrant point names spill out of the chart at the right edge
- where: packages/plot/src/quadrant/compile.ts:113 (pointMarks)
- scenario: Place a point called Enterprise at x = 1 in a 400 px wide PlotView. The point sits at the right padding and the start-aligned label begins another 11 px to its right. The name is clipped by the canvas, and dragging an interior point to the right edge produces the same loss. Place the name to the left where it fits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: point labels always grow rightward
- confidence: sure

## An open radar drag loses the point being dragged as it crosses the rim
- where: packages/plot/src/radar/compile.ts:140 (curveMarks)
- scenario: Drag a radar's largest value from 100 to 120 with no explicit max. The drag supplies the old 0–100 domain to compilePlot, and curveMarks removes the point mark as soon as the value exceeds 100. The point reappears at the refitted rim on commit. Preview should keep the dragged point visible at the boundary while retaining the held domain.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared clipping drops the active point in held-domain previews
- confidence: sure

## Editing one radar value creates zero-valued points on other axes
- where: packages/plot/src/radar/edit.ts:12 (setRadarValue)
- scenario: Use the three-axis chart with a one-value curve from radar/structure.test.ts. Drag that curve's first point from 4 to 3. The compiler originally draws only its first point, but the edit writes [3, 0, 0], creating two additional points and changing the outline on axes the user did not edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a single-value edit normalizes the entire curve
- confidence: sure

## Radar drag rounding can make a configured rim value unreachable
- where: packages/plot/src/radar/edit.ts:44 (radarValueAt)
- scenario: Configure a radar with min 0 and max 96.3. Drag a point to or past the rim. The closed scale returns 96.3, then the drag rounds it down to 96 on the 2-unit grid. Clamping afterward leaves it at 96 so the user cannot set the point to the configured endpoint by dragging.
- evidence: read
- severity: low
- fix:
- size: line
- cause: clamped endpoints are rounded before being returned
- confidence: sure

## A dense chart's summary keeps showing the old value during a drag
- where: packages/plot/src/plotShape.ts:89 (plotShape)
- scenario: Select a point on a dense line chart in a canvas with plot editing and the aggregate painter installed, then drag it while the chart is aggregated. The selected point previews its new position, but the bins still include its previous value until release. The drag supplies preview data for the marks and the summary reads and caches only the committed root spec.
- evidence: read
- severity: medium
- fix: packages/plot/src/editing/dragAction.ts
- size: design
- cause: aggregation and mark previews consume different chart specs
- confidence: sure

## Plot spacing includes space where no series values are drawn
- where: packages/plot/src/plotShape.ts:39 (spacingOf)
- scenario: At device scale 1, render 200 evenly spaced band values in a 400 px wide vertical XY chart. The ladder uses 2 px per value and stays in full detail, although axes and padding make the plotted width less than 400 px and the actual spacing less than the documented 2 px threshold.
- evidence: read
- severity: low
- fix: packages/plot/src/xychart/compile.ts
- size: function
- cause: aggregation estimates spacing from the outer box
- confidence: sure

## Files read

packages/plot/src/pie/types.ts
packages/plot/src/plotData.ts
packages/plot/src/plotScene.ts
packages/plot/src/plotShape.ts
packages/plot/src/plotViewSync.ts
packages/plot/src/quadrant/compile.ts
packages/plot/src/quadrant/edit.ts
packages/plot/src/quadrant/editor.ts
packages/plot/src/quadrant/schema.ts
packages/plot/src/quadrant/structure.ts
packages/plot/src/quadrant/types.ts
packages/plot/src/radar/compile.ts
packages/plot/src/radar/edit.ts

<!-- done: 9 findings, files read: 13 -->
