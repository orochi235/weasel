## Redrawing a plot moves interleaved annotations above marks they previously covered only in part

- where: packages/plot/src/plotScene.ts:132 (plotMarkOps)
- scenario: Insert a child annotation between an XY chart's grid and its data marks so that the grid is behind the annotation and the data is in front. After replacePlotData, the replacement block starts at the first old mark and all its marks precede the annotation, changing the stacking order promised by replacePlotData.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: replacement collapses all marks to a single insertion slot
- confidence: sure

## Aggregating an XY plot hides annotations between its series marks

- where: packages/plot/src/plotShape.ts:70 (keptChildren)
- scenario: Add a plain scene child between two series marks, then zoom out until the aggregate rung activates. The annotation goes missing because the kept ranges stop at the first and last series marks and the middle includes only selected series marks. The annotation should stay visible as the series changes representation.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: assumes the series marks form an uninterrupted child range
- confidence: sure

## XY aggregation uses the outer box to decide how far apart plotted values are

- where: packages/plot/src/plotShape.ts:40 (spacingOf)
- scenario: Draw 150 band categories in a 300-pixel-wide vertical chart at one device pixel per unit. The rung sees 2 pixels between neighbors and draws all marks. The actual bands are closer than 2 pixels after the axis labels and padding take their share, so the chart should aggregate under the stated threshold.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/compile.ts
- size: function
- cause: divides outer box width by value count instead of using the fitted slot spacing
- confidence: sure

## Quadrant point names at the right edge run past the chart box

- where: packages/plot/src/quadrant/compile.ts:113 (pointMarks)
- scenario: Drag a point named "Customer satisfaction" all the way right in a standalone chart. Its center is at the chart width minus 12 and the label begins another 11 pixels to the right with the default radius. Almost the entire name falls outside the canvas, where it cannot be read or reached for in-place editing. The label should be placed within the chart when a point is near its right edge.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: unconditional right-facing label placement
- confidence: sure

## An undo redraw can overwrite a newer chart supplied synchronously by onChange

- where: packages/plot/src/plotViewSync.ts:98 (usePlotPropsSync)
- scenario: Edit a chart, resize its PlotView, then undo. In onChange, use React flushSync to supply a new data object, for example a normalized copy of the undo result. The prop effect draws that new spec and records it as given. The original undo subscriber then resumes with the trait captured before the callback, recognizes it as stale, and redraws the old spec over the new prop. The newly supplied chart should win.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: uses a captured trait after a synchronous external callback can replace it
- confidence: likely

## Equal radar bounds silently raise the explicit rim value

- where: packages/plot/src/radar/compile.ts:41 (radarDomain)
- scenario: Enter 5 as both Center value and Rim value in the radar schema, with a data value of 5. Both edits are accepted, but the chart renders the point at the center of a scale that ends at 6 while the rim field still reads 5. Equal explicit bounds should be rejected or have an explicit degenerate-domain behavior.
- evidence: read
- severity: medium
- fix: packages/plot/src/radar/schema.ts, packages/plot/src/radar/types.ts
- size: design
- cause: fallback for an inferred zero-length domain also rewrites an explicit bound
- confidence: sure

## Radar data can extend beyond the visible polygon rim

- where: packages/plot/src/radar/compile.ts:119 (curveMarks)
- scenario: Set a three-axis radar to polygon graticule with a 0–100 domain and a curve with values 150, 100, 100. The fills and outlines between the first spoke and its neighbors cross the triangular outer ring, then continue until the circular clip boundary. The data should be clipped at the visible triangular rim.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: uses a circular clip area even when the outer ring is a polygon
- confidence: sure

## Radar drags cannot reach some explicit scale endpoints

- where: packages/plot/src/radar/edit.ts:44 (radarValueAt)
- scenario: Set the center to 0.013 and the rim to 1.013, then drag a point into the center or past the rim. The 0.02 snap grid maps those endpoints inward to 0.02 and 1.02 respectively, with the latter clamped back to 1.013. The center remains unreachable even though the polar scale has already clamped the projected pointer to 0.013.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: rounds already-clamped endpoints on a zero-anchored grid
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

<!-- done: 8 findings, files read: 13 -->
