## Redrawing a plot can collide with a retained annotation's node ID
- where: packages/plot/src/plotScene.ts:76 (markSpecs)
- scenario: Add a non-mark annotation whose scene ID equals the ID of a mark absent from the current chart, then edit the chart so that mark appears. The redraw keeps the annotation and attempts to insert the new mark under its already occupied scene ID. Both children should survive the redraw.
- evidence: read
- severity: medium
- fix: packages/plot/src/plotScene.ts
- size: function
- cause: deterministic mark IDs without collision handling
- confidence: sure

## Quadrant labels leave the chart at the right boundary
- where: packages/plot/src/quadrant/compile.ts:113 (pointMarks)
- scenario: Drag a named point to x = 1 on the default chart. Its marker sits at the right padding and its start-anchored name begins another radius plus 6 px to the right, leaving virtually no room for the name in the chart box. The label should remain readable at the reachable endpoint.
- evidence: read
- severity: medium
- fix: packages/plot/src/quadrant/compile.ts
- size: function
- cause: fixed rightward label placement
- confidence: sure

## Radar collapses negative values when only a zero rim is specified
- where: packages/plot/src/radar/compile.ts:38 (radarDomain)
- scenario: Omit min, set max to 0, and plot values -10, -5 and -2. The computed domain is [-1, 0], and every value is held at the center. The inferred lower bound should accommodate the negative data when zero is explicitly the outer bound.
- evidence: read
- severity: medium
- fix: packages/plot/src/radar/compile.ts
- size: function
- cause: missing lower bound inferred without data
- confidence: likely

## Radar curve geometry can extend outside the polygon graticule
- where: packages/plot/src/radar/compile.ts:119 (curveMarks)
- scenario: Use three axes, a polygon graticule, max 10, and values [20, 20, 0]. The edge between the first two values crosses outside the outer triangle but inside the circular clip. The rendered fill and outline should stop at the displayed rim.
- evidence: read
- severity: medium
- fix: packages/plot/src/radar/compile.ts
- size: function
- cause: shared circular clip for polygon and circular rims
- confidence: sure

## An explicit radar maximum changes when it equals the minimum
- where: packages/plot/src/radar/compile.ts:41 (radarDomain)
- scenario: Set both bounds to 10 while configuring a radar chart. The code silently substitutes 11 for the requested rim, so a value of 10 plots at the center and a drag can write a value above the explicit maximum. Reject the invalid range or resolve it without silently permitting values above the specified maximum.
- evidence: read
- severity: low
- fix: packages/plot/src/radar/compile.ts, packages/plot/src/radar/schema.ts
- size: design
- cause: degenerate inferred and explicit bounds share a fallback
- confidence: sure

## Dense charts use the outer box to decide whether marks are distinguishable
- where: packages/plot/src/plotShape.ts:41 (spacingOf)
- scenario: At one device pixel per unit, render a 220 px vertical chart with 100 categories and a value axis whose labels and padding take more than 20 px. The painter reports 2.2 px spacing and keeps the full rung even though the physical category centers are less than 2 px apart. Use the interval between laid-out category centers for the threshold.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/compile.ts
- size: function
- cause: outer box used in place of category range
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

<!-- done: 6 findings, files read: 13 -->
