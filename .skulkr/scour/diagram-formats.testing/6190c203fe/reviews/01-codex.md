## Graph sweeps discard the data supplied by the fitted page
- where: packages/diagram-formats/src/testing/sweepGraph.ts:46 (sweepGraph)
- scenario: Supply a page base with a format-specific graph, such as a graph with the enclosing container required by the writer. Both the page baseline and item probes use the stock three-node graph instead, so the sweep can report losses caused by missing context.
- evidence: read
- severity: medium
- size: line
- cause: rebuilding data from the unfitted page
- confidence: sure

## The round-trip sample iterator skips chart and sequence page fields
- where: packages/diagram-formats/src/testing/sweepData.ts:79 (sampledPages)
- scenario: The JSON round-trip test iterates sampledPages. It never receives the page-level name "Another" or the sequence page's multiline name, because the iterator only visits data and embedded record tables. A codec can drop such a page field without that round-trip assertion seeing it.
- evidence: read
- severity: medium
- size: function
- cause: page sample tables omitted from enumeration
- confidence: sure

## The graph page data probe skips the format's surrounding graph setup
- where: packages/diagram-formats/src/testing/sweepGraph.ts:58 (sweepGraph)
- scenario: The Kanban sweep supplies an around callback that puts cards in a column. Its page baseline has that column, but the PAGE_SAMPLES.data trial replaces the entire graph with a bare node and no columns. The result compares a board to a graph outside the writer's fitted context, so it cannot isolate the data change it claims to test.
- evidence: read
- severity: medium
- size: line
- cause: applying around before the sampled data is substituted
- confidence: sure

## Authored fixtures omit the theme settings applied by the stencil tool
- where: packages/diagram-formats/src/testing/authoredScene.ts:46 (authoredScene)
- scenario: Place a pool and a labeled shape in the night-theme fixture. The chart app passes the theme's container and lane styles when building the pool and its font and theme font size when building the shape. The fixture leaves those arguments unset, so an export test advertised as exercising user-authored content can miss the styles and typography the tool actually writes.
- evidence: read
- severity: medium
- size: function
- cause: incomplete stencil build options
- confidence: sure

## Unidentified parallel edges sort differently with different property insertion order
- where: packages/diagram-formats/src/testing/samePage.ts:9 (byId)
- scenario: Compare two graph pages with the same anonymous edges from a to b, labeled "go" and "stop". Give the "stop" edge on the second page its label property first and construct the other records with from first. The JSON-string comparison makes "stop" sort first on the second page and "go" on the first, so the order-insensitive comparison rejects equivalent edge lists.
- evidence: read
- severity: low
- size: function
- cause: comparing property-order-sensitive JSON strings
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

<!-- done: 5 findings, files read: 10 -->
