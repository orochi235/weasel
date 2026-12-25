## Manual stencil draws a sideways trapezoid
- where: packages/diagram/src/stencils/flowchart.ts:11 (FLOWCHART_STENCILS)
- scenario: Place Manual in a flowchart → the outline and palette glyph use a side-facing trapezoid with vertical parallel edges. The manual-operation symbol has horizontal parallel edges with the wider edge on top.
- evidence: read
- severity: low
- fix: packages/diagram/src/outlines/flowchart.ts, packages/diagram-formats/src/mermaid/flowchart/write.ts, packages/diagram-formats/src/mermaid/flowchart/read.ts
- size: design
- cause: manual operation mapped to the sideways trapezoid
- confidence: sure

## UML Package cannot contain classes or export as a namespace
- where: packages/diagram/src/stencils/uml.ts:44 (UML_STENCILS)
- scenario: Place Package, name it and place a class inside its visible bounds → Package is an ordinary diagram body, so the class has no package membership and the Mermaid class writer emits the package itself as a class. A UML package should group its classes and export as a namespace, which the writer already does for containers.
- evidence: read
- severity: medium
- size: design
- cause: package represented as a folder-shaped node with no container role
- confidence: sure

## The stencil fixture rejects correctly fitted multiline labels
- where: packages/diagram/src/stencils/stencils.fixture.ts:73 (expectStencilBuilds)
- scenario: Check a stencil with a default label of two eight-character lines in a 90 px rectangular body → the builder measures the lines separately and fits them in the 74 px padded width, but the fixture passes the entire string to its single-line measure and asserts a width of 115 px.
- evidence: read
- severity: low
- size: line
- cause: width assertion bypasses multiline row measurement
- confidence: sure

## The stencil fixture ignores letter spacing when checking text fit
- where: packages/diagram/src/stencils/stencils.fixture.ts:19 (measure)
- scenario: Check a fixed-width stencil with a tracked heading → the fixture gives the heading the same advance as an untracked heading, so it can report that the click size accommodates the heading even though the production canvas measurement includes tracking and grows the body.
- evidence: read
- severity: low
- size: line
- cause: fixture measure drops the declared tracking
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

<!-- done: 4 findings, files read: 14 -->
