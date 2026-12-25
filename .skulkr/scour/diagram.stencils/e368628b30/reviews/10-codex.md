## A theme change removes the Vacancy stencil's dashed border
- where: packages/diagram/src/stencils/org.ts:30 (ORG_STENCILS)
- scenario: Place a Vacancy card in an org chart and switch from Paper to another built-in theme. The card starts with its explicit [6, 4] dash. The theme rewrite removes it because the stencil insertion stores the stroke without an own-line entry and the new theme supplies a solid default. The Vacancy card should keep its distinctive dashed border across theme changes.
- evidence: read
- severity: medium
- fix: packages/diagram/src/stencil.ts
- size: function
- cause: stencil stroke override has no ownership metadata
- confidence: sure

## The stencil fixture measures multiline rows as one long line
- where: packages/diagram/src/stencils/stencils.fixture.ts:73 (expectStencilBuilds)
- scenario: Check a stencil with the two-line label `ABABABAB\nAB` already exercised in packages/diagram/src/faceRemeasure.test.ts. In a 76 px rectangular body the 60 px inner row fits the longest line (54 px) under the fixture's measure. The fixture measures the whole string as 74 px and rejects the valid row.
- evidence: read
- severity: low
- fix: packages/diagram/src/stencils/stencils.fixture.ts
- size: line
- cause: assertion bypasses the builder's per-line measurement
- confidence: sure

## The group build test passes without checking any container stencil
- where: packages/diagram/src/stencils/stencils.fixture.ts:40 (expectStencilsBuild)
- scenario: The notation suite calls this helper for Kanban under a test named “builds every stencil at its own size.” The fixture checks the card but never inserts the Board, so a Board preset with the wrong axis or missing lane names still passes. The same filter skips the architecture group, C4 boundaries, and composite and concurrent state presets.
- evidence: read
- severity: low
- fix: packages/diagram/src/stencils/notations.test.ts
- size: function
- cause: group build coverage filters out the container insertion path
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
