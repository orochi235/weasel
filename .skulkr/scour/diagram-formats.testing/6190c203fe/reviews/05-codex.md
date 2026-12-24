## The graph sweep discards custom page data before writing
- where: packages/diagram-formats/src/testing/sweepGraph.ts:46 (sweepGraph)
- scenario: The C4 coverage test supplies an empty graph as its page base. Both the page sweep baseline at line 58 and the item sweeps rebuild their data from the stock graph, so page probes such as name are written with three stock nodes and an edge instead of the supplied empty graph. Item probes likewise lose any custom companion data in the page base.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: data rebuilt from the stock page after merging the fit
- confidence: sure

## Graph page data probes bypass the format's fixture preparation
- where: packages/diagram-formats/src/testing/sweepGraph.ts:58 (sweepGraph)
- scenario: The Kanban sweep's around callback places nodes in a column. The page data probe replaces the prepared baseline with the stock data sample containing node a and no columns. The writer sees an unplaced card, so the comparison includes the effect of removing the column instead of comparing two prepared Kanban pages.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preparation happens before the sweep substitutes the field
- confidence: sure

## The JSON sample iterator omits page-field probes
- where: packages/diagram-formats/src/testing/sweepData.ts:79 (sampledPages)
- scenario: jsonPlotFields.test.ts uses sampledPages to check exact page equality on round trip. The iterator always supplies the constant SHEET metadata and never yields the plot or sequence page samples, so that equality check never sees the supplied alternate page IDs, names, widths, or heights.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only record and data entries feed the iterator
- confidence: sure

## The page export fixture places its text row outside the intended inset
- where: packages/diagram-formats/src/testing/pageScene.ts:42 (pageScene)
- scenario: The row at (30,30) is added with parent a, whose origin is (20,20). The scene composes the supplied pose as local, putting the row at (50,50) in world space. Its 40-wide box runs to x=90 while the body ends at x=80. Page placement preserves that already shifted world pose. The export fixture should place the row at the intended world inset (30,30).
- evidence: read
- severity: low
- fix:
- size: line
- cause: world coordinates stored as a child-local pose
- confidence: sure

## Parallel edges can sort differently when equivalent objects use different property order
- where: packages/diagram-formats/src/testing/samePage.ts:10 (byId)
- scenario: Compare two pages containing the same unlabeled and labeled a-to-b edges without IDs. If one producer constructs both edges with from and to first and another constructs the labeled edge with label first, the string comparator can put the labeled edge on opposite sides of the unlabeled edge. A deep page comparison then fails even though both pages contain the same edges.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tie breaker serializes object insertion order
- confidence: sure

## The region color sweep never probes clearing a theme dash
- where: packages/diagram-formats/src/testing/sweepGraph.ts:35 (REGION_COLOR_SAMPLES)
- scenario: A paper-theme container with colors.dash set to an empty array explicitly clears the theme dash. The region sample removes the inherited empty-array default case without adding it as a changed value, so a writer can mishandle the explicit solid override without the region sweep exercising it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty dash removed instead of moved to the changed samples
- confidence: sure

## Files read

packages/diagram-formats/src/testing/asGraph.ts
packages/diagram-formats/src/testing/authoredScene.ts
packages/diagram-formats/src/testing/docScene.ts
packages/diagram-formats/src/testing/graphSamples.ts
packages/diagram-formats/src/testing/pageScene.ts
packages/diagram-formats/src/testing/plotSamples.ts
packages/diagram-formats/src/testing/samePage.ts
packages/diagram-formats/src/testing/sequenceSamples.ts
packages/diagram-formats/src/testing/sweepData.ts
packages/diagram-formats/src/testing/sweepGraph.ts
<!-- done: 6 findings, files read: 10 -->
