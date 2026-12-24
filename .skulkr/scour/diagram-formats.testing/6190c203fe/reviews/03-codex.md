## The graph sweep discards the fitted page's data
- where: packages/diagram-formats/src/testing/sweepGraph.ts:58 (sweepGraph)
- scenario: The C4 coverage test supplies an empty graph in page.base. The page sweep overwrites it with the stock three nodes and edge, so page fields are tested against a different graph from the one the caller specified.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/testing/sweepGraph.ts
- size: function
- cause: reconstruction from plain.data after merging the fitted page
- confidence: sure

## Graph page data variants bypass the format's fixture setup
- where: packages/diagram-formats/src/testing/sweepGraph.ts:58 (sweepGraph)
- scenario: The kanban coverage test uses around to put every node in a column. The baseline gets that column, but the PAGE_SAMPLES.data variant supplies only node a and no containers and goes straight to writePage. A comparison can then reflect the missing required column instead of the intended graph-data change.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/testing/sweepGraph.ts
- size: function
- cause: fixture setup applied before sample substitution
- confidence: sure

## The JSON round-trip sample iterator omits page-field variants
- where: packages/diagram-formats/src/testing/sweepData.ts:79 (sampledPages)
- scenario: jsonPlotFields.test.ts iterates sampledPages to assert full round-trip equality. The plot page name Another and sequence page name Plan never reach that assertion because the iterator only pulls chart and sequence record entries. A writer and reader can corrupt a page name while preserving enough variation for the separate coverage sweep to pass.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/testing/sweepData.ts
- size: function
- cause: page samples are only registered with the writer sweeps
- confidence: sure

## Anonymous edges sort differently when their properties are assembled in a different order
- where: packages/diagram-formats/src/testing/samePage.ts:10 (byId)
- scenario: Compare anonymous edges a → b and b → a, labeled z and a respectively. If one page constructs edges with from first and another constructs them with label first, JSON.stringify sorts the first page by source and the second by label. sortedPage can then report different pages even though each edge has the same field values.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/testing/samePage.ts
- size: function
- cause: property-order-sensitive sort key
- confidence: sure

## The sequence sweep only exercises async on a head that cannot represent it
- where: packages/diagram-formats/src/testing/sequenceSamples.ts:57 (STEP_SAMPLES)
- scenario: The async sample sets true on the base message's arrow head, so the Mermaid sweep only tests the loss warning. A regression that silently drops async on an open-head message can pass the field sweep because no async probe writes that supported combination.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/testing/sequenceSamples.ts
- size: function
- cause: single baseline for a head-dependent field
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
