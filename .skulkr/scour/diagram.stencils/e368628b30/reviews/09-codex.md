## The Manual flowchart tool inserts a demultiplexer silhouette
- where: packages/diagram/src/stencils/flowchart.ts:11 (FLOWCHART_STENCILS)
- scenario: Click Manual in the flowchart palette → the stencil inserts the sideways trapezoid documented as a demultiplexer, with one vertical side taller than the other. A manual operation needs the trapezoid with horizontal top and bottom and sloping sides.
- evidence: read
- severity: low
- fix: packages/diagram/src/outlines/flowchart.ts, packages/diagram/src/outlines/table.ts
- size: function
- cause: reused sideways trapezoid
- confidence: sure

## The stencil fixture rejects multiline text that fits
- where: packages/diagram/src/stencils/stencils.fixture.ts:73 (expectStencilBuilds)
- scenario: Check a 100×80 rectangular stencil with one default-style label reading `First line\nNext line` → the builder measures each line separately and both fit the 84px padded width, but the fixture measures the entire string at once and demands 128px. This valid stencil should pass.
- evidence: read
- severity: low
- fix:
- size: line
- cause: width assertion bypasses per-line measurement
- confidence: sure

## The stencil fixture can pass text that overflows because of letter spacing
- where: packages/diagram/src/stencils/stencils.fixture.ts:18 (measure)
- scenario: Check a 96px-wide rectangular stencil with a 12px label of ten M characters and `tracking: 0.25` → the fixture gives the label 68px of advance against an 80px row, ignoring the extra 30px of tracking. The real measurement path includes tracking, so the fixture should reject the row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixture measurer ignores tracking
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
