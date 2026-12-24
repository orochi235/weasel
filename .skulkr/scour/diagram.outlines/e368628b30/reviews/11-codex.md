## A one-pixel resize across square makes stadium rows jump between a narrow column and a short strip
- where: packages/diagram/src/outlines/flowchart.ts:106 (stadium.content)
- scenario: Resize a 99×100 stadium to 100×100. The usable rectangle changes from about 93×36 to 35×94 even though the silhouette changes by only one pixel. A 70px label that fit before widening now overflows or wraps. The square should join the two orientations continuously.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: asymmetric content spans exchanged at the square boundary
- confidence: sure

## A tall authored stadium can lose its rows after automatic body sizing
- where: packages/diagram/src/outlines/flowchart.ts:114 (stadium.boxForContent)
- scenario: Give a stadium a body that needs 60×40 and an authored pose of 80×101. The outline returns a 100×40 floor, which growToBody combines with the pose to make 100×101. The tall branch provides only about 35.9px of usable content height, short of the measured 40px. Automatic body sizing should preserve room for the measured rows.
- evidence: read
- severity: medium
- fix: packages/diagram/src/body.ts
- size: design
- cause: a wide-orientation floor applied independently to each dimension
- confidence: sure

## Automatic body sizing can leave a labeled state bar with a zero-height content box
- where: packages/diagram/src/outlines/states.ts:54 (bar.boxForContent)
- scenario: A bar with a body requiring 60×20 and an authored 40×100 pose gets a 60×26 floor. growToBody makes it 60×100, and bar.content assigns all the height to the vertical bar and returns a zero-height label box. A bar that allows a label needs sizing that accounts for its authored orientation or a declaration that disallows rows on the vertical variant.
- evidence: read
- severity: medium
- fix: packages/diagram/src/body.ts
- size: design
- cause: a width floor based on measured height while orientation depends on the final height
- confidence: sure

## Registering a literal name can replace an unrelated turned outline
- where: packages/diagram/src/outlines/table.ts:57 (resolveOutline)
- scenario: Register an outline named `~turned:trapezoid`, a string accepted by registerOutline. A downward demux in symbolFlow also resolves this exact string, so its silhouette and sizing change to the unrelated registration even though trapezoid was never shadowed. The generated turn and a user-registered literal name need distinct identities.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/symbolFlow.ts, packages/diagram/src/outline.ts
- size: design
- cause: generated outline names share the unrestricted registration namespace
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

<!-- done: 4 findings, files read: 12 -->
