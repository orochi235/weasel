## The stencil fixture rejects multiline rows that fit
- where: packages/diagram/src/stencils/stencils.fixture.ts:73 (expectStencilBuilds)
- scenario: Give the fixture a 100 × 80 rectangular stencil with one label containing `First line\nSecond line`. Body layout calls the fixture's measurer once per line and places a 30px-high row with 84px of usable width. The assertion measures the whole string as one line, reports 148px, and fails a stencil whose longest line is 74px wide.
- evidence: read
- severity: low
- size: line
- cause: width assertion bypasses the body's multiline measurement
- confidence: sure

## The fixture misses stencil growth caused by tracking
- where: packages/diagram/src/stencils/stencils.fixture.ts:19 (measure)
- scenario: A 90px-wide rectangular stencil with label `0123456789` at 12px and tracking 0.2 passes the fixture with a measured width of 68px plus 16px of padding. The documented headless insertion path without a measure callback estimates 72px before tracking and adds 24px of tracking, so clicking places a 112px-wide body. The fixture's own-size assertion should catch this mismatch.
- evidence: read
- severity: low
- size: line
- cause: the fixture measurer ignores tracking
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
<!-- done: 2 findings, files read: 14 -->
