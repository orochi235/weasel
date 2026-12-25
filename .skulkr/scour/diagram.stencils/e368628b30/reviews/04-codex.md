## Manual operation stencil inserts a sideways demultiplexer
- where: packages/diagram/src/stencils/flowchart.ts:11 (FLOWCHART_STENCILS)
- scenario: Choose Manual from the flowchart palette and click to insert it. The figure narrows toward the left, matching the demultiplexer outline and its sideways palette icon. A manual operation narrows toward the bottom.
- evidence: read
- severity: medium
- fix: packages/diagram/src/outlines/flowchart.ts, packages/diagram-formats/src/mermaid/flowchart/read.ts
- size: design
- cause: manual operation shares the sideways trapezoid outline
- confidence: sure

## Abstract class stencil puts the Mermaid abstract marker before the return type
- where: packages/diagram/src/stencils/uml.ts:41 (UML_STENCILS)
- scenario: Place the default Abstract class and export its Mermaid class diagram. The authored-notation test confirms the writer emits `+ draw()* void`. Mermaid's operation classifier belongs at the end of the member when a return type is present, as in `+ draw() void*`, so the exported operation loses its abstract classification.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/authoredNotations.test.ts
- size: line
- cause: abstract classifier stored before the return type
- confidence: likely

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
