## Resnapping around a behavior's new start can move a held endpoint
- where: packages/editing/src/actions/insert/frame.ts:66 (shapeEndpoints)
- scenario: Shift-draw a line whose end snaps to a point target while its start is free. An onMove behavior shifts the start vertically. The loop protects the held end against a returned current, but the final resnap uses the shifted start. The target can fall outside the new 15-degree constraint and the end moves off it, despite the action promising that behaviors cannot move a held point.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: the second snap ignores the first snap's hold
- confidence: sure

## Switching Alt while repositioning resizes the carried shape
- where: packages/editing/src/actions/insert/frame.ts:113 (nextFrame)
- scenario: Drag a rectangle from (0, 0) to (40, 20), hold Space, then press Alt and move to (45, 25). The carried reach is still (40, 20), but the new Alt state interprets it as a half extent and changes the rectangle from 40×20 to 80×40 while Space is carrying it.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts
- size: function
- cause: carry freezes endpoint offsets but reinterprets the origin mode
- confidence: sure

## Repositioning drops a snapped endpoint's landing even without moving it
- where: packages/editing/src/actions/insert/frame.ts:89 (carryStart)
- scenario: Snap a line's end to a connector port whose snap outcome includes landing metadata. Hold Space and release at the same world point with a modifier change, such as releasing Shift. The release samples a carry with zero displacement. The carry clears the end outcome in SpanSnap and the kept-reach path never replaces it. The line still ends on the port, but the insert dep loses the landing it needs to attach it.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: zero-distance carry clears endpoint snap state
- confidence: sure

## Placed lines grow for a minimum size that dragged lines ignore
- where: packages/editing/src/actions/insert/placeAction.ts:55 (placeAction)
- scenario: Bind click and drag for a line with size 40×20 and minSize 80×80. A click draws a line spanning 80×80, changing its angle from the configured diagonal. A drag ignores minSize for the same kind, and the placed line's extras also omit the minimum.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: click sizes are floored before applying the kind's minimum-size policy
- confidence: sure

## A minimum can move a polygon whose explicit radius already satisfies it
- where: packages/editing/src/actions/insert/shape.ts:93 (insertShape)
- scenario: A corner-origin triangle binding supplies radius 30 with no explicit center. Drag from (0, 0) to (40, 10), with a turn of zero and a 20×20 minimum. The triangle at radius 30 already measures 45×about 52, but the minimum expands the drag box's height to about 27. The default center comes from that expanded box, so enabling a minimum the shape already meets moves the triangle.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: explicit radius and fallback drag box are both enlarged independently
- confidence: sure

## The quantized preview measures landing in the document frame during a live parent transform
- where: packages/editing/src/actions/insert/lands.ts:47 (worldOf)
- scenario: Insert into a container whose live effective frame is scaled relative to its document frame, with stored quantization rounding the child's local width. The insert site converts world coordinates through scenePoseFrame, which reads the effective frame, but the landing preview converts the quantization delta through sceneViewPoseAdapter, which reads the document pose. A one-unit local width change under a live 2× scale should change the preview by two world units. The preview instead applies the document scale.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: mismatched pose readers for the two directions of conversion
- confidence: sure

## A custom insert loses its style payload when any standard style option is set
- where: packages/editing/src/actions/insert/shape.ts:99 (insertShape)
- scenario: A custom kind passes a style object with its own fields to its insert dep, as supported by the unknown-kind parameter passthrough. Adding a top-level fill option causes insertShape to replace the entire style object with the extracted fill, and the custom dep no longer receives its fields. Both drag and click take this path.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: normalized style replaces passthrough style
- confidence: sure

## Files read

packages/editing/src/actions/insert/action.ts
packages/editing/src/actions/insert/commit.ts
packages/editing/src/actions/insert/extras.ts
packages/editing/src/actions/insert/frame.ts
packages/editing/src/actions/insert/geometry.ts
packages/editing/src/actions/insert/lands.ts
packages/editing/src/actions/insert/live.ts
packages/editing/src/actions/insert/params.ts
packages/editing/src/actions/insert/placeAction.ts
packages/editing/src/actions/insert/repositionAction.ts
packages/editing/src/actions/insert/rotateAction.ts
packages/editing/src/actions/insert/session.ts
packages/editing/src/actions/insert/shape.ts
packages/editing/src/actions/insert/style.ts

<!-- done: 7 findings, files read: 14 -->
