## Close-only SVG paths pass the empty-outline check
- where: packages/diagram/src/outlines/fromD.ts:13 (parseUnitD)
- scenario: `outlineFromD('M0.5 0.5Z')` accepts an outline with no drawable segment. The builder emits only a move and a close, so the predicate sees a non-move command and reports success. This input should be rejected as drawing nothing, as should a move-only detail with a trailing close.
- evidence: read
- severity: low
- fix:
- size: line
- cause: close command counted as a drawable segment
- confidence: sure

## Invalid SVG arguments can silently change an outline
- where: packages/diagram/src/outlines/fromD.ts:24 (strictD)
- scenario: `outlineFromD('M0 0H1|V1H0Z')` accepts the path as though the stray pipe were absent. The non-arc tokenizer searches the argument run for numbers and silently drops the pipe, so the warning callback that enforces strictness never runs. The constructor promises to reject malformed SVG path data.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathData.ts, packages/geom/src/paths/pathFromD.ts
- size: function
- cause: strict constructor relies on a tokenizer that discards invalid input
- confidence: sure

## Mutating the options after construction bypasses content validation
- where: packages/diagram/src/outlines/fromD.ts:38 (outlineFromD)
- scenario: Create a definition with a valid `content` object of width 0.5, register it, then reuse the options object and set `content.width = 0`. The first registered definition now provides zero width for layout and returns Infinity from `boxForContent` for any positive requested width. It should keep using the validated width that was supplied at construction.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: closures retain the caller's mutable bounds object
- confidence: sure

## A very short subprocess draws its marker above the node
- where: packages/diagram/src/outlines/bpmn.ts:80 (subprocess.detail)
- scenario: A 20 × 5 subprocess gives the marker a side of 5/3 but keeps a 4 px bottom gap. The top of the marker is 2/3 px above the node. The detail should shrink with its gap or disappear when it cannot fit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: marker side shrinks while the bottom gap stays fixed
- confidence: sure

## A component's header can run under its UML glyph
- where: packages/diagram/src/outlines/modeling.ts:20 (component.detail)
- scenario: Use `outline: 'component'` with a header row whose text uses the available width, or with a right-aligned header aside. The glyph occupies x = width − 23 through width − 6 and y = 6 through 18 at ordinary sizes. The header is laid out across the padded bounds before `stackRows` consults the outline's content box for subsequent rows, so header text can overlap the glyph.
- evidence: read
- severity: medium
- fix: packages/diagram/src/body.ts
- size: design
- cause: glyph clearance applies only to rows below the header
- confidence: sure

## A narrow component's glyph can occupy the center reserved for its label
- where: packages/diagram/src/outlines/modeling.ts:15 (iconScaleFor)
- scenario: In a 40 × 24 component the glyph stays full-size and the left tab reaches x = 17. The content inset on each side is then clamped to 20, so the returned label box has zero width and its centerline at x = 20 goes through the glyph. Fixed-size components need the glyph and centered content to fit together. The scaling breakpoint only allows for one side's clearance although layout reserves it on both sides.
- evidence: read
- severity: low
- fix:
- size: line
- cause: glyph scales against a different width budget than its two content gutters
- confidence: sure

## Round rectangles, octagons, and cubes can lose row space when a node grows
- where: packages/diagram/src/outlines/figures.ts:44 (roundRectOutline.boxForContent)
- scenario: For a padded 60 × 20 row requirement, the round rectangle returns a width of about 62.16. Give the node that width and an authored height of 80. `growToBody` in body.ts keeps both dimensions, but the larger height increases the radius to 10, leaving only about 56.31 px of content width. The same cross-axis shrink occurs with the octagon and cube's shorter-side inset and with the subprocess's rounded content. The measured floor should still fit the rows when the authored height is larger.
- evidence: read
- severity: medium
- fix: packages/diagram/src/body.ts, packages/diagram/src/outlines/types.ts, packages/diagram/src/outlines/storage.ts, packages/diagram/src/outlines/bpmn.ts
- size: design
- cause: caller treats an aspect-dependent inverse as independent lower bounds
- confidence: sure

## A square stadium leaves no width for its rows
- where: packages/diagram/src/outlines/flowchart.ts:98 (stadium.content)
- scenario: A padded 60 × 30 label gets a 90 × 30 sizing floor. An authored height of 90 keeps the grown node at 90 × 90, where the stadium's horizontal branch returns zero content width. The circle drawn in that box can contain the 60 × 30 rectangle with room to spare.
- evidence: read
- severity: medium
- fix: packages/diagram/src/body.ts
- size: function
- cause: content uses only the flat span, which disappears at a square aspect ratio
- confidence: sure

## Labeled figures can leave side ports floating in empty space
- where: packages/diagram/src/outlines/figures.ts:148 (figureOver)
- scenario: A 40 × 160 network switch draws its device in the 40 px square ending at y ≈ 101.82. Its path starts at y ≈ 84.22, but the side ports are projected horizontally at the full box's midpoint y = 80. The rays miss and the ports stay on the empty bounds edge, so a link attached there stops short of the painted switch. The projection needs to account for where the device is actually drawn.
- evidence: read
- severity: medium
- fix: packages/diagram/src/ports.ts, packages/diagram/src/onOutline.ts
- size: design
- cause: outline placement and port projection use different centers
- confidence: sure

## Disposing one painter can stop outline updates for other painters
- where: packages/diagram/src/outlines/table.ts:36 (onOutlinesChange)
- scenario: Call `registerDiagramShape()` twice, as two mounted diagrams do. Both pass the same `refreshNodeShapes` function to `onOutlinesChange`, and the underlying emitter holds that callback only once. Disposing the first call removes the shared listener even though the second painter is still registered. Registering or removing an outline afterward fails to invalidate cached shapes in the remaining diagram.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: a callback-keyed subscription is treated as independently disposable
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

<!-- done: 10 findings, files read: 11 -->
