## Redrawing a plot changes the stacking of an annotation between marks
- where: packages/plot/src/plotScene.ts:132 (plotMarkOps)
- scenario: Insert a guide between two series marks so the later series draws over it. Editing a value deletes all marks and reinserts them contiguously at the first mark's slot, moving the later series below the guide. The guide should keep its relative stacking for marks that survive the edit.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: replacement assumes marks occupy a contiguous child block
- confidence: sure

## Aggregation hides annotations placed between series marks
- where: packages/plot/src/plotShape.ts:70 (keptChildren)
- scenario: Add a plain annotation node between series marks and zoom out past the aggregation threshold. The annotation disappears along with the summarized marks because only the two ends and selected series marks are returned. The annotation should remain visible at either zoom.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: skipped child interval is assumed to contain only series marks
- confidence: sure

## The aggregation cutoff uses the outer box instead of the spacing of plotted marks
- where: packages/plot/src/plotShape.ts:41 (spacingOf)
- scenario: A 400-pixel-wide chart has 100 values and 250 explicit category labels. The category scale assigns 250 bands across the inner width, so neighboring values stand less than two pixels apart at unit zoom. The ladder computes four pixels and draws every mark. Axis gutters can also put actual spacing below the cutoff on charts with one label per value.
- evidence: read
- severity: medium
- fix: packages/plot/src/xychart/compile.ts
- size: design
- cause: density estimate ignores the category scale and fitted plot area
- confidence: sure

## A plot root loses its styled background and border when it aggregates
- where: packages/plot/src/plotShape.ts:95 (plotShape)
- scenario: A scene host adds a group background and border to a plot root. At full zoom the core group painter draws them. The aggregate rung replaces its output with only the summary, so the background and border disappear on zoom out.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/defaultDrawOne.ts
- size: function
- cause: aggregate painter replaces the group's own drawing
- confidence: sure

## Undo callbacks see marks drawn with the previous drawing settings
- where: packages/plot/src/plotViewSync.ts:88 (usePlotPropsSync)
- scenario: Edit a chart, change its theme, then undo. An onChange handler that synchronously reads or exports the scene sees the restored old theme and marks because the handler runs before the sync hook redraws them. The reported edit should already be drawn with the current settings.
- evidence: read
- severity: low
- fix:
- size: function
- cause: notifies before reconciling restored marks
- confidence: sure

## Quadrant points at the right edge put their labels outside the chart
- where: packages/plot/src/quadrant/compile.ts:113 (pointMarks)
- scenario: Drag a point to x = 1 in a quadrant chart rendered by a fixed-width PlotView. Its label starts to the right of the point by its radius plus the gap, with only the chart padding available. An ordinary name such as Prospective customers is cut off. The label needs room or an inward placement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: point labels always extend right with no allowance for their width
- confidence: sure

## A long top-spoke label can collapse an otherwise roomy radar
- where: packages/plot/src/radar/compile.ts:154 (compileRadar)
- scenario: A 400-pixel-wide radar without a legend has a centered top-spoke label measuring 220 pixels and short labels elsewhere. The label fits centered above the radar, but the layout reserves its full width on both sides and collapses the radius to one pixel. The horizontal reservation should reflect each label's angle and anchor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: uses maximum label width as a symmetric gutter
- confidence: sure

## Radar dragging can stop short of an explicit fractional endpoint
- where: packages/plot/src/radar/edit.ts:44 (radarValueAt)
- scenario: Set the domain to 0 through 9.81, then drag a value to or past the rim. The scale first clamps the input to 9.81 and rounding snaps it inward to 9.8. The final clamp cannot recover the endpoint, so the drag cannot set the advertised maximum.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: endpoint is rounded after clamping the projected pointer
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
