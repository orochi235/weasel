## The Manual flowchart stencil inserts the opposite trapezoid from Mermaid's Manual shape
- where: packages/diagram/src/stencils/flowchart.ts:11 (FLOWCHART_STENCILS)
- scenario: Insert Manual from the flowchart palette and export the result to Mermaid. The plain `trapezoid` outline writes the ordinary trapezoid token. The Mermaid flowchart reader puts `manual` in its mirrored-shape set, so the palette creates the very approximation the importer warns about when it encounters the corresponding Manual symbol.
- evidence: read
- severity: low
- fix: packages/diagram/src/outlines/flowchart.ts, packages/diagram-formats/src/mermaid/flowchart/read.ts, packages/diagram-formats/src/mermaid/flowchart/write.ts
- size: design
- cause: Manual shares a single asymmetric outline with its mirror
- confidence: sure

## Dropping an org chart card on a Department leaves it outside the department
- where: packages/diagram/src/stencils/org.ts:33 (ORG_STENCILS)
- scenario: Insert a Department and then drop a Person on it. Department builds as an ordinary rectangular body, so the stencil insertion path cannot select it as a container parent. Moving the department leaves the person's card behind, even though the stencil group describes departments as holding people.
- evidence: read
- severity: medium
- fix: packages/diagram/src/stencils/org.ts
- size: line
- cause: department uses a shape stencil instead of a container stencil
- confidence: sure

## The shared stencil build check skips the board, boundaries, and composite states
- where: packages/diagram/src/stencils/stencils.fixture.ts:40 (expectStencilsBuild)
- scenario: The notation test calls this helper to verify that every stencil builds. Its filter removes the Kanban Board, C4 boundaries, Architecture Group, and State Composite and Concurrent stencils before attempting any insert. A regression in a board's initial lanes or a boundary's title can pass the shared check without exercising the entry.
- evidence: read
- severity: low
- fix: packages/diagram/src/stencils/notations.test.ts
- size: function
- cause: build assertions cover only shape stencils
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
