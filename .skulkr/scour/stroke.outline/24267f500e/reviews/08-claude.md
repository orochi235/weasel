# stroke_2 findings

## strokeToPath's inner/outer-aligned outline stops the line at a different marker inset than the renderer draws
- where: packages/stroke/src/strokeToPath.ts:64-73 (outlineOf)
- scenario: an open polygon path stroked `{ width: 4, align: 'outer', markerEnd: 'arrow' }` (any non-rect path that `ribbonAligns` rejects, marker with default size). `outlineOf` computes `strokeInsets(sized, width)` from the undoubled width (inset 3·4 = 12) and passes it to the doubled ribbon. The renderer's cut path (`renderer/src/draw/pathPaint.ts` `cutAlignedRibbon` → `strokeMesh(cmd.path, doubledStroke(cmd.stroke))`, `strokeMeshCache.ts:90`) resolves `strokeInsets` against the doubled stroke's width, so a default-size head insets 3·8 = 24 while the head itself is drawn at size 4 (`markerCommands` reads the undoubled stroke). The canvas shows a gap between line and arrowhead that the outline from `strokeToPath` does not have, against the file's own claim that "the outline and the drawn stroke cannot disagree". The same aligned-ribbon construction (double the width and vertexWidths, center, cut) is written twice, once here and once as `doubledStroke` in the renderer, and the two disagree on insets.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/pathPaint.ts, packages/renderer/src/cache/strokeMeshCache.ts (resolve insets from the undoubled width, ideally one shared "aligned ribbon stroke + insets" helper in @weasel-js/stroke used by both)
- size: function
- cause: doubled stroke reused for inset resolution; duplicated aligned-ribbon recipe
- confidence: likely

## A zero-length dash due exactly at a closed subpath's seam is dropped when the start was in a gap
- where: packages/stroke/src/tessellate/dash.ts:213-216 (splitForDash, tail handling)
- scenario: a closed polyline of perimeter P, a dotted pattern with a zero-length dash (e.g. `[0, 3]`, round cap) and a phase that puts a dot exactly at P but not at 0 (P = 10, phase 2: dots due at 1, 4, 7, 10). At the start, p0 sits in a gap, so no dot is emitted there. The walk ends with a one-point "on" run at p0; the tail check skips it because `pl.closed`, on the stated assumption that "on a closed line that point is the start, whose dash already drew". That only holds when P is a multiple of the pattern's cycle; here the dot at the seam never draws, while SVG draws it. Needs the dot to fall exactly on the seam, so it is reached mostly when lengths are round numbers.
- evidence: read
- severity: low
- fix: packages/stroke/src/tessellate/dash.ts
- size: line
- cause: closed-seam case assumes the start's phase equals the end's
- confidence: likely

## Files read
packages/stroke/src/strokeMarkerShapes.ts
packages/stroke/src/strokeMarkers.ts
packages/stroke/src/strokeToPath.ts
packages/stroke/src/tessellate/dash.ts
packages/stroke/src/tessellate/expandPolyline.ts
packages/stroke/src/tessellate/flattening.ts
packages/stroke/src/tessellate/innerJoins.ts

<!-- done: 2 findings, files read: 7 -->
