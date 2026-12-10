## component's content box leaves less side clearance than its glyph takes on boxes 29–92px wide
- where: packages/diagram/src/outlines/modeling.ts:35 (component.content)
- scenario: a component 80px wide and 40px tall. `detail` scales the glyph by `min(1, w/ICON_SIDE, h/ICON_TALL)` = 1, so the glyph and its left tabs reach from `x + w - 23` (margin 6, body 14, half a tab 3) to the right edge, over rows y+6…y+18. `content` clears only `min(ICON_SIDE, w/4)` = 20px on each side, so the content box's right edge sits at `x + w - 20`. A label laid out across the content box's width runs 3px under the glyph's tabs. The doc comment on `ICON_SIDE` promises the opposite. The two functions make the same call (how much room the glyph needs) with different shrink rules: the glyph only shrinks once w < 29, while the clearance starts shrinking once w < 116. The content clearance should follow the glyph's own scale, e.g. `ICON_SIDE * s` with the same `s`.
- evidence: read
- severity: low
- fix: packages/diagram/src/outlines/modeling.ts
- size: function
- cause: glyph scale and content clearance shrink by different rules
- confidence: likely

## parseUnitD accepts path data that only moves and closes, which draws nothing
- where: packages/diagram/src/outlines/fromD.ts:14 (parseUnitD)
- scenario: `outlineFromD('M0 0Z')` or `'M0.5 0.5ZM0.2 0.2Z'`. `pathFromD` emits M and Z (close) commands. The check `commands.every((c) => c === PATH_M)` fails because of the Z, so the input counts as drawing something and `outlineFromD` returns an outline with an empty silhouette. Nothing can pick that node and nothing gets painted. The function's own contract says it throws on path data that draws nothing. The check should look for a drawing command (line or curve), not for "only M".
- evidence: read
- severity: low
- fix: packages/diagram/src/outlines/fromD.ts
- size: line
- cause: "draws nothing" test only excludes all-moveto data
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
