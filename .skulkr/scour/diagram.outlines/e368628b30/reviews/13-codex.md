## Stadium label space jumps when a near-square box changes orientation
- where: packages/diagram/src/outlines/flowchart.ts:106 (stadium.content)
- scenario: Resize a labeled stadium from 80×80 to 80×81. Its outline barely changes, but the row region switches from about 28×75 to 75×29, so a multirow body that fit before can clip when given more height.
- evidence: read
- severity: medium
- size: function
- cause: swaps two unequal spans at the square boundary
- confidence: sure

## Component content remains off-center after there is room for equal margins
- where: packages/diagram/src/outlines/modeling.ts:37 (component.content)
- scenario: A 70×40 UML component has room for two 29px margins and a 12px centered content region. Its row region instead starts at x+12 and ends at x+41, so a centered label lands at x+26.5 instead of x+35 despite the documented centering rule.
- evidence: read
- severity: low
- size: line
- cause: left clearance ramps up after the equal-margin threshold
- confidence: sure

## An imported path collapsed to a point passes the empty-outline check
- where: packages/diagram/src/outlines/fromD.ts:13 (parseUnitD)
- scenario: After collapsing a closed contour to one point in a source drawing, pass its exported path `M0.5 0.5L0.5 0.5L0.5 0.5Z` to `outlineFromD`. The line opcodes pass the check even though the contour has no fill or stroke segment. The factory accepts an invisible silhouette despite promising to throw for data that draws nothing. The same check accepts a fill-only diagram mark with that path.
- evidence: read
- severity: low
- size: function
- cause: tests opcode presence instead of whether a segment has extent
- confidence: sure

## A registered name can intercept the generated name for a turned outline
- where: packages/diagram/src/outlines/table.ts:57 (resolveOutline)
- scenario: Register both `trapezoid` and `~turned:trapezoid` from a custom shape library. A downward demux asks for the turned trapezoid, but the exact lookup returns the second registration directly. Its path, content and sizing come from an unrelated definition while its ports are still turned. Both names are accepted by the registration API.
- evidence: read
- severity: low
- size: design
- cause: synthetic outline names share the unrestricted registration namespace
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
