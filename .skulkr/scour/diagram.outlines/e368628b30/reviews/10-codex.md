## A stadium label loses most of its available width when the node gets wider
- where: packages/diagram/src/outlines/flowchart.ts:107 (stadium.content)
- scenario: Resize a 99×100 terminator to 100×100. The returned label width drops from about 92.8 px to 35.4 px as the branch swaps the long and cross dimensions. A row that fit at 99 px can suddenly wrap or clip when the node gains width, even though the new silhouette still has room for the previous content rectangle.
- evidence: read
- severity: medium
- fix: packages/diagram/src/outlines/flowchart.ts
- size: function
- cause: asymmetric content insets switch axes at square bounds
- confidence: sure

## Empty SVG geometry can pass the outline factory's drawing check
- where: packages/diagram/src/outlines/fromD.ts:13 (parseUnitD)
- scenario: A custom outline author passes `M0.5 0.5L0.5 0.5Z`, for example after collapsing a segment while editing exported SVG. The closed subpath has no area or stroke length, but the line opcode lets it pass and `outlineFromD` returns a definition that paints no silhouette. The factory promises to reject data that draws nothing.
- evidence: read
- severity: low
- fix: packages/diagram/src/outlines/fromD.ts
- size: function
- cause: drawing detection checks opcodes without examining segment geometry
- confidence: sure

## A registered name can intercept the mirrored form of a different outline
- where: packages/diagram/src/outlines/table.ts:57 (resolveOutline)
- scenario: A diagram plugin registers both `intake` and `~turned:intake` as distinct custom shapes. A downward branch using `intake` resolves its generated outline name to the second registration, so it draws and sizes against the other shape instead of mirroring `intake`. The registration API allows arbitrary names and does not reserve the prefix.
- evidence: read
- severity: low
- fix: packages/diagram/src/outlines/table.ts, packages/diagram/src/effect/symbolFlow.ts
- size: design
- cause: generated orientation names share the registration namespace
- confidence: sure

## Files read

packages/diagram/src/outlines/bpmn.ts
packages/diagram/src/outlines/figures.ts
packages/diagram/src/outlines/flowchart.ts
packages/diagram/src/outlines/fromD.ts
packages/diagram/src/outlines/modeling.ts
packages/diagram/src/outlines/network.ts
packages/diagram/src/outlines/participants.ts
packages/diagram/src/outlines/states.ts
packages/diagram/src/outlines/storage.ts
packages/diagram/src/outlines/table.ts
packages/diagram/src/outlines/transpose.ts
packages/diagram/src/outlines/types.ts

<!-- done: 3 findings, files read: 12 -->
