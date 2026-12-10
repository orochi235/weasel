## A component's content box runs under its glyph in a box 29–116 px wide
- where: packages/diagram/src/outlines/modeling.ts:34 (component.content)
- scenario: a `component` node resized to 80×40. The glyph is drawn at full size (s = min(1, 80/29, 40/24) = 1), so its tabs reach from x+57 to x+74 across y+6..y+18. `content` keeps only min(29, 80/4) = 20 px clear per side, so the content box ends at x+60 and spans the full height: a centered label in a short box runs 3 px under the glyph's tabs. The glyph shrinks by `w / ICON_SIDE` while the content's side shrinks by `w / 4`, two different answers to "how much room does the glyph take". Content should keep clear what the glyph actually occupies (`ICON_SIDE * s`, as `detail` computes `s`).
- evidence: read
- severity: low
- fix: packages/diagram/src/outlines/modeling.ts
- size: function
- cause: content side clamped by w/4, glyph scaled by w/ICON_SIDE
- confidence: sure

## The event-based gateway draws one ring around its pentagon, BPMN's instantiating variant
- where: packages/diagram/src/outlines/bpmn.ts:66 (eventGateway)
- scenario: placing `eventGateway` draws a diamond with a single circle and a pentagon. BPMN 2.0 draws the plain event-based gateway with two concentric circles around the pentagon; a single circle marks the exclusive event-based gateway that *instantiates* a process. A diagram reader sees the wrong gateway type. Should be `ring(0.22) + ring(0.18) + PENTAGON` (or similar), matching `intermediateEvent`'s double ring.
- evidence: read
- severity: low
- size: line
- cause: marker missing inner ring
- confidence: likely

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
packages/diagram/src/outlines/types.ts

<!-- done: 2 findings, files read: 11 -->
