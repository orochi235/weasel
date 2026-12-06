## A zero-length dash due exactly at a closed subpath's end is dropped even when the start drew no dash there
- where: packages/stroke/src/tessellate/dash.ts:208 (splitForDash, tail handling)
- scenario: closed rect of perimeter 40 starting at a corner, `dash: [0, 3]`, `cap: 'round'` (a dotted outline), `dashOffset: 2`. The walk starts 2 into the pattern, which is mid-gap, so no dot is drawn at p0. Dots fall at arc 1, 4, …, 37, 40. The last gap ends exactly at p0 (arc 40), `flushAndAdvance(end)` opens a 2-point run for the zero-length dash, and the tail branch skips it because `!pl.closed` is false. Its comment gives the reason as "that point is the start, whose dash already drew", which holds only when the pattern state at arc 0 equals the state at arc P. With an offset it doesn't, so the dot at the corner disappears. The same loop with offset 0, or open, draws it. A marching-ants animation that steps `dashOffset` over integer perimeters hits this every few frames, so one dot flickers.
- evidence: read (traced by hand against `dashPhase`/`dashPattern` in packages/paint/src/paint.ts)
- severity: medium
- fix: packages/stroke/src/tessellate/dash.ts
- size: line
- cause: closed-loop skip assumes the start state equals the end state
- confidence: likely

## strokeToPath throws on a `null` entry in `vertexWidths`, which every other reader accepts as "use the stroke width"
- where: packages/stroke/src/strokeToPath.ts:74 (outlineOf)
- scenario: a stroke with `align: 'inner'` on a non-rect path and `vertexWidths: [4, null, 6]`, for example from JSON with a hole filled by `null`. `vertexHalfWidths` (paint/src/vertexWidth.ts:35) treats `null` as the fallback width and the renderer draws it. The cut branch maps each entry through `scaleVertexWidth`, and for `null` (`typeof null === 'object'`) that reads `null.left` and throws a TypeError. An outline export crashes on a stroke the canvas draws fine.
- evidence: read
- severity: low
- fix: packages/stroke/src/strokeToPath.ts (or make scaleVertexWidth pass a non-entry through), packages/paint/src/vertexWidth.ts
- size: line
- cause: scaling skips the null-tolerant resolution path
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
