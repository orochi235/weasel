## Narrow UML components lose the entire label width
- where: packages/diagram/src/outlines/modeling.ts:34 (component.content)
- scenario: Resize a component to 55×70. The glyph ends up in the upper-right, but reserving 27.5 px on each side leaves zero width for every row. Even a centered 8 px label fits beside the glyph, whose left edge is at x + 32.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: symmetric padding includes the glyph's outer margin on both sides and can consume the entire box
- confidence: sure

## The subprocess marker escapes the node when it is resized short
- where: packages/diagram/src/outlines/bpmn.ts:80 (subprocess.detail)
- scenario: Resize a subprocess to 60×5. The marker side becomes 5/3 px, but the bottom gap stays 4 px, placing the marker's top roughly 0.67 px above the node instead of keeping the boxed plus inside it.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: marker size shrinks but its bottom gap stays fixed
- confidence: sure

## An SVG path containing only a moveto and close is accepted as a drawable outline
- where: packages/diagram/src/outlines/fromD.ts:13 (parseUnitD)
- scenario: Call outlineFromD('M0.5 0.5Z'), or use that string as a diagram mark. The close opcode makes the path pass the draws-nothing check even though it closes an empty subpath. The documented error is never reported.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: emptiness test treats the close opcode as drawing geometry
- confidence: sure

## Invalid punctuation in SVG path commands is silently skipped
- where: packages/diagram/src/outlines/fromD.ts:9 (parseUnitD)
- scenario: An authored outline or mark contains 'M0 0L1:0L1 1Z'. The numeric scanner extracts 1 and 0 around the colon and emits no warning, so outlineFromD accepts and draws it despite the documented rejection of malformed path data.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/pathData.ts, packages/geom/src/paths/pathFromD.ts
- size: function
- cause: strict validation relies on diagnostics from a scanner that skips invalid separators
- confidence: sure

## Mutating the input content bounds changes an already-created outline
- where: packages/diagram/src/outlines/fromD.ts:39 (outlineFromD)
- scenario: Create an outline using a mutable content rect, then reuse it to configure another outline by setting its width to zero. The first outline's boxForContent now divides by zero and returns Infinity, despite its content having passed validation at construction.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: callbacks close over the caller's mutable validated object
- confidence: sure

## A square stadium gives its label no usable width
- where: packages/diagram/src/outlines/flowchart.ts:99 (stadium.content)
- scenario: Give a terminator 100×100 bounds. Its painted outline is a circle, but its content width is zero, so even a short row cannot use the ample space in the middle. The same problem occurs when a measured 100×40 terminator grows to 100×100 to match neighboring nodes.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: content uses only the straight span between the end caps, even when that span vanishes
- confidence: sure

## State figures give rows space outside their painted silhouettes
- where: packages/diagram/src/outlines/states.ts:31 (start), packages/diagram/src/outlines/states.ts:36 (end), packages/diagram/src/outlines/states.ts:51 (bar)
- scenario: A labeled end state in a 100×40 box draws a centered 40 px circle but gives rows all 100 px of width. An 80 px row extends beyond the circle despite passing body sizing. A horizontal 80×20 fork similarly gives rows 20 px of height even though the painted bar is only 6 px thick.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: figures shrink within their bounds but inherit full-bounds content layout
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

<!-- done: 7 findings, files read: 11 -->
