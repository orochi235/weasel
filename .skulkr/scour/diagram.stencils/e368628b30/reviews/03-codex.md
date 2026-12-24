## The architecture Disk tool shows a database cylinder
- where: packages/diagram/src/stencils/architecture.ts:14 (ARCHITECTURE_STENCILS)
- scenario: Open the Architecture palette and compare Disk with Database. Both tools show the same database-cylinder glyph, but Disk inserts the drive case and platter from the disk outline. The Disk glyph should identify the drive that the tool inserts.
- evidence: read
- severity: low
- fix: packages/diagram/src/icons.gen.ts (regenerated from the diagram icon sources)
- size: line
- cause: Disk reuses the Database glyph
- confidence: sure

## The stencil fixture checks header text against the wrong area
- where: packages/diagram/src/stencils/stencils.fixture.ts:64 (expectStencilBuilds)
- scenario: Pass the fixture a 160 × 100 diamond stencil with only a header row containing “Table” and the aside “T”. The builder places the header and aside in a band at the top, with text starting 4 px below the top. The fixture tests them against the diamond's inset content box and fails even though both text nodes are correctly placed in their header band.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Header bands and body content share one containment check
- confidence: sure

## The C4 palette omits component databases and queues
- where: packages/diagram/src/stencils/c4.ts:43 (C4_STENCILS)
- scenario: Author a C4 component diagram and try to place a component database or component queue from the palette. The group promises the store and queue variants C4 supports, but offers only a plain Component. Choosing a Container database or queue instead creates the wrong kind. The Mermaid adapter already reads and writes ComponentDb and ComponentQueue.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Component variants absent from the stencil catalog
- confidence: sure

## Files read

packages/diagram/src/stencils/architecture.ts
packages/diagram/src/stencils/bpmn.ts
packages/diagram/src/stencils/c4.ts
packages/diagram/src/stencils/containers.ts
packages/diagram/src/stencils/erd.ts
packages/diagram/src/stencils/flowchart.ts
packages/diagram/src/stencils/kanban.ts
packages/diagram/src/stencils/mindMap.ts
packages/diagram/src/stencils/network.ts
packages/diagram/src/stencils/org.ts
packages/diagram/src/stencils/requirement.ts
packages/diagram/src/stencils/state.ts
packages/diagram/src/stencils/stencils.fixture.ts
packages/diagram/src/stencils/uml.ts

<!-- done: 3 findings, files read: 14 -->
