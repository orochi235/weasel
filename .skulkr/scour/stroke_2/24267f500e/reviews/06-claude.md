## A dash phase landing within float noise of a dash's end emits a near-zero dash, which a round or square cap paints as a dot
- where: packages/stroke/src/tessellate/dash.ts:140 (splitForDash, phase walk)
- scenario: `dash: [0.1, 0.1]`, `dashOffset: 0.3`, `cap: 'round'`. `dashPhase` gives `0.3 % 0.2 = 0.09999999999999998`, so the walk stops in the first dash with `dashRemaining = 2.8e-17` and `onPhase = true`. The first segment then takes the `else` branch, extends the run with a point 2.8e-17 from point 0, and `flushAndAdvance` pushes that 2-point run. `expandPolyline` gives it a full round cap at each end: a dot one stroke-width across at the line's start. Position 0.3 is really the start of a gap, so nothing should draw there. Inside the walk the same case is snapped (`if (dashRemaining <= 1e-9) flushAndAdvance(end)`), but the phase setup applies no such snap, so one question (is this dash used up?) gets two answers. Animated `dashOffset` (marching ants) passes through such values on some frames, and each one flickers a dot.
- evidence: read (traced the float arithmetic)
- severity: medium
- size: line
- cause: phase setup has no epsilon snap; the walk does
- confidence: sure

## Hollow markers show the ribbon's round/square cap inside the hollow
- where: packages/stroke/src/strokeMarkerShapes.ts:107 (BUILTIN_MARKERS `triangle-hollow`, and `diamond-hollow` at 120)
- scenario: a stroke with `cap: 'round'` (or `'square'`) and `markerEnd: 'triangle-hollow'`. The inset stops the ribbon at x = -4, the triangle's back edge, but `expandPolyline` still adds the cap there, which reaches 0.5 marker units forward to x = -3.5. The outline (width 0.5) covers the back edge only out to -3.75, so a half-disc or square nub 0.25 units deep shows inside the hollow. The comment says the inset exists "so the line does not show through the hollow". `diamond-hollow` behaves the same way: the cap reaches past its back vertex into the open interior. `markerInset` and `trimInSpace` never look at `cap`. The filled heads hide the cap, and the crow-zero circles' outlines just cover it, so only the hollow heads show it.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerInset.ts, packages/stroke/src/strokeMarkerShapes.ts
- size: function
- cause: inset ignores cap extension
- confidence: likely

## strokeToPath treats an infinite width as drawable, then builds marker heads at infinite size
- where: packages/stroke/src/strokeToPath.ts:61 (outlineOf)
- scenario: `strokeToPath(path, { width: Infinity, markerEnd: 'arrow' })`. `!(width > 0)` lets Infinity through. `tessellateStroke` draws nothing, because it gates on `widthHasInk`, which requires a finite width. But `markerHeads` and `strokeInsets` scale their geometry by Infinity, which gives NaN/Infinity coords, and those go into `pathUnion`. The doc promises "A stroke with no width answers an empty path". The renderer and the tessellator use `widthHasInk`; this function uses a separate test that disagrees with it.
- evidence: read
- severity: low
- size: line
- cause: `width > 0` instead of `widthHasInk`
- confidence: likely

## Files read
packages/stroke/src/strokeMarkerShapes.ts
packages/stroke/src/strokeMarkers.ts
packages/stroke/src/strokeToPath.ts
packages/stroke/src/tessellate/dash.ts
packages/stroke/src/tessellate/expandPolyline.ts
packages/stroke/src/tessellate/flattening.ts
packages/stroke/src/tessellate/innerJoins.ts

<!-- done: 3 findings, files read: 7 -->
