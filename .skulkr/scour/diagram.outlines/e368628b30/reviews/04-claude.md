## A component's content box runs under its corner glyph in a box narrower than 92px
- where: packages/diagram/src/outlines/modeling.ts:34 (component.content)
- scenario: a `component` node 60×40. `content` keeps `min(ICON_SIDE, w / 4)` = 15px clear on each side, so the rows span x 15..45. The glyph only shrinks below `w = ICON_SIDE` (29px), so here it draws at full size, from `w - margin - iw - tw/2` = 37 to 54, y 6..18. A centered label wider than 14px runs under the glyph. The comment on `ICON_SIDE` promises that a label never does. Any width from 29 to 92 overlaps; the content side should shrink at the same rate as the glyph, or the glyph should scale with `side`.
- evidence: read
- severity: low
- size: function
- cause: content side clamps to w/4 while glyph scale clamps to w/ICON_SIDE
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
packages/diagram/src/outlines/types.ts

<!-- done: 1 findings, files read: 11 -->
