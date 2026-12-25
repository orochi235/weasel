## The Architecture junction's visible dot lands above the placement point
- where: packages/diagram/src/stencils/architecture.ts:17 (ARCHITECTURE_STENCILS)
- scenario: Click at (100, 100) to place a junction on the line between two services. The centered 12×24 pose starts at y=88, and the start outline draws the dot in its top 12 pixels, so the dot is centered at y=94. The lower half is reserved for a label the stencil explicitly omits. A junction placed on the line should have its dot centered at the click.
- evidence: read
- severity: low
- fix: packages/diagram/src/outlines/states.ts, packages/diagram-formats/src/mermaid/architecture/coverage.ts
- size: function
- cause: unlabelled junction uses an outline with a label strip
- confidence: sure

## The stencil fixture measures multiline text as one line
- where: packages/diagram/src/stencils/stencils.fixture.ts:73 (expectStencilBuilds)
- scenario: Give the fixture a 100×64 rectangular stencil with a label of "First line\nSecond line". Body layout measures each line separately and fits both in the 84-pixel inner width. The fixture measures the whole string as 22 characters on one line and rejects the correctly laid-out stencil. Multiline labels are supported and exercised by body.test.ts.
- evidence: read
- severity: low
- size: line
- cause: width check bypasses multiline measurement
- confidence: sure

## State start and end dots are drawn above their placement point
- where: packages/diagram/src/stencils/state.ts:13 (STATE_STENCILS)
- scenario: Click along a row of states to add a start or end dot. Both stencils place a centered 20×40 box, but the visible circle occupies only the top 20 pixels, making its center 10 pixels above the clicked row. Both stencils suppress text, so the lower half is empty.
- evidence: read
- severity: low
- fix: packages/diagram/src/outlines/states.ts
- size: function
- cause: textless pseudostates retain a label strip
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
