## The page export fixture stores its text row in the wrong frame
- where: packages/diagram-formats/src/testing/pageScene.ts:42 (pageScene)
- scenario: The red diamond starts at (20, 20) and its 40 × 20 row is stored at (30, 30) under that diamond. The scene composes the row to (50, 50), so the text row extends past the diamond's bounding box instead of occupying the centered box at world (30, 30). Reparenting the body onto its page preserves the already shifted row.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/testing/pageScene.ts
- size: line
- cause: world coordinates stored as a child-local pose
- confidence: sure

## The graph sweep discards the fixture's supplied page data
- where: packages/diagram-formats/src/testing/sweepGraph.ts:46 (sweepGraph)
- scenario: The C4 sweep supplies a page base with empty nodes and edges. Both the page probes and the nested probes replace that data with the three-node generic fixture, so a writer called through this fit never receives the specified empty baseline. A fit that supplies an enclosing container or different neighbors loses those as well.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/testing/sweepGraph.ts
- size: function
- cause: both fixture builders rebuild from plain.data
- confidence: sure

## Graph page data probes bypass the format's fixture adapter
- where: packages/diagram-formats/src/testing/sweepGraph.ts:58 (sweepGraph)
- scenario: The kanban sweep's around callback puts every card in a column, and the baseline receives that column. The page data probe replaces it with the single sample card and no columns, then writes directly. A difference or warning can therefore come from removing the required column, and the probe can miss loss of the card itself.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/testing/sweepGraph.ts
- size: function
- cause: adapter runs before the field override
- confidence: sure

## The region color sweep skips the explicit solid override
- where: packages/diagram-formats/src/testing/sweepGraph.ts:35 (REGION_COLOR_SAMPLES)
- scenario: A DOT container can set dash to [] to override the theme's dashed outline. The region sample removes [] from the equivalent values but never adds a solid-override probe. The DOT fit starts with dash already set to [], so its sweep exercises adding patterns without checking whether an explicit solid override survives a dashed baseline.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/testing/sweepGraph.ts, packages/diagram-formats/src/dot/coverage.test.ts
- size: function
- cause: solid dash omitted from the region samples
- confidence: sure

## The JSON round-trip sample iterator omits page-level variants
- where: packages/diagram-formats/src/testing/sweepData.ts:79 (sampledPages)
- scenario: The JSON round-trip test iterates sampledPages. Plot and sequence sweeps write page variants such as changing a page id to q or a sequence name to a multiline value, but the iterator only builds pages from inner data samples and always uses the fixed sheet. The round-trip assertion therefore never sees those page variants, even though a writer changing its text for the field can still satisfy the writer sweep while the reader drops it.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/testing/sweepData.ts
- size: function
- cause: iterator visits the record tables only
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
