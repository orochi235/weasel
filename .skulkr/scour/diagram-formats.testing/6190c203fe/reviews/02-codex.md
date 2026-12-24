## Graph sweep discards the fitted page's graph
- where: packages/diagram-formats/src/testing/sweepGraph.ts:46 (sweepGraph)
- scenario: The C4 coverage test supplies a page base with empty nodes and edges, but the page baseline explicitly replaces that data with the default three nodes and edge, and the item sweeps also merge into the default graph. A fitted graph with different surrounding items therefore never provides the requested context.
- evidence: read
- severity: medium
- size: function
- cause: graph construction reads plain.data after merging the page fit
- confidence: sure

## Graph page data probes bypass the format's context adapter
- where: packages/diagram-formats/src/testing/sweepGraph.ts:58 (sweepGraph)
- scenario: The Kanban coverage test supplies an adapter that puts the cards in a column. The baseline page is adapted, but the page data sample that substitutes a single node is sent straight to the writer without a column. The probe can count the loss of the column as a response to the data change.
- evidence: read
- severity: medium
- size: line
- cause: page data is adapted before the sweep substitutes field values
- confidence: sure

## Chart and sequence round-trip enumeration omits page-field samples
- where: packages/diagram-formats/src/testing/sweepData.ts:79 (sampledPages)
- scenario: The Diagram JSON round-trip test loops over sampledPages expecting every value to read back. The helper never generates variants such as a sequence page named Two\nlines or a plot page with id q. A writer that emits those fields and a reader that silently loses them can pass both the writer sweep and the equality test.
- evidence: read
- severity: medium
- size: function
- cause: enumeration includes record entries only
- confidence: sure

## Warning-only changes on defaults produce duplicate faults
- where: packages/diagram-formats/src/testing/sweepData.ts:41 (sweep)
- scenario: If a plot writer warns for orientation vertical while leaving the text identical to the implicit default, sweepCoverage emits a changed-warnings fault and the local default check emits a second fault for the same value. Set deduplication keeps both because their messages differ.
- evidence: read
- severity: low
- size: line
- cause: both the registry and the local default check report warning-only differences
- confidence: sure

## Region color sweep never tries clearing a container's inherited dash
- where: packages/diagram-formats/src/testing/sweepGraph.ts:35 (REGION_COLOR_SAMPLES)
- scenario: A paper-theme container inherits a dashed stroke. A writer can correctly handle all three nonempty dash arrays but silently drop an explicit empty dash that makes the stroke solid. The sweep removes the empty dash from the default-equivalence cases and never puts it among the changes, so the regression passes.
- evidence: read
- severity: medium
- size: line
- cause: the nondefault empty dash is discarded when adapting the node samples
- confidence: sure

## Kanban page comparison erases card order within columns
- where: packages/diagram-formats/src/testing/samePage.ts:19 (sortedPage)
- scenario: A Kanban column with cards ordered b then a compares equal to the same column ordered a then b. The Kanban writer iterates lane.members in order to emit cards, so the existing round-trip comparison can miss a change to the board's displayed card order.
- evidence: read
- severity: medium
- size: function
- cause: lane members are treated as an unordered set for every notation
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
