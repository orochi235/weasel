## A narrow component's content box runs under its corner glyph
- where: packages/diagram/src/outlines/modeling.ts:35 (component.content)
- scenario: a `component` node under 92px wide (e.g. resized to 80×60, or sized to rows whose content box is narrower than 34px). `content` cuts its side to `w / 4` (20px at 80 wide), but `detail` keeps the glyph full size until `w < 29`, so the glyph still reaches 23px in from the right edge. The content box's right edge sits 20px in, so a row filling the content width (a header band, a divider, a wrapped label) runs 3px under the glyph's top-right corner. The doc comment on `ICON_SIDE` promises the reverse: "so a centered label never runs under it". The side cut and the glyph's shrink should follow one rule.
- evidence: read
- severity: low
- fix: packages/diagram/src/outlines/modeling.ts
- size: function
- cause: content and detail shrink at different widths
- confidence: likely

## The event-based gateway's marker has one ring where BPMN draws two
- where: packages/diagram/src/outlines/bpmn.ts:69 (eventGateway)
- scenario: draw an `eventGateway`. BPMN 2.0 marks an event-based gateway with a pentagon inside a double circle (an intermediate event's ring). This code draws `ring(0.22) + PENTAGON`, a single circle. In BPMN notation a single circle around the pentagon is the exclusive event-based gateway that starts a process instance, so the figure reads as that other gateway type.
- evidence: read
- severity: low
- fix: packages/diagram/src/outlines/bpmn.ts
- size: line
- cause: marker missing its inner ring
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
