## Caps and bevel wedges wind opposite to their segment quads
- where: packages/stroke/src/tessellate/ribbon.ts:68 (emitCap), packages/stroke/src/tessellate/ribbon.ts:324 (emitRoundJoin), packages/stroke/src/tessellate/ribbon.ts:342 (emitBevel)
- scenario: Tessellate a horizontal line with a round or square cap, or an east-to-north turn with a round or bevel join. The segment indices have positive signed area and the cap or wedge indices have negative signed area. A consumer drawing this mesh with face culling loses the cap or wedge, even though the outline includes it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reversed triangle indices
- confidence: sure

## A round join at a zero-width nib edge can sweep around the wrong side
- where: packages/stroke/src/tessellate/ribbon.ts:299 (emitRoundJoin)
- scenario: Draw east and then north with a horizontal zero-ratio nib and a round join. The east segment ends at the joint itself, so its outer vector is (0, 0). The join uses angle 0 for that vector instead of the east segment's outer normal at −π/2. This collapses the expected quarter-turn sweep to zero. Reversing the turn can instead produce a long sweep and ink on the wrong side.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: angle derived from a zero-length radius
- confidence: sure

## A miter can extend along the outgoing segment when its width jumps
- where: packages/stroke/src/tessellate/ribbon.ts:233 (emitJoin)
- scenario: Join an eastward segment of constant width 2 to one turning 30° toward +y with constant width 6. These widths can come from a broad nib or world vertex widths under a stretched pixel-stroke metric. Relative to the corner, the outer points are (0, −1) and (1.5, −2.60), and the computed apex is about (4.27, −1). The apex lies forward along the outgoing outer edge, although the join needs the backward extension. The default limit accepts this short miter, so on a short outgoing segment it can stick past the end cap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: intersection tests infinite lines in place of directed extensions
- confidence: sure

## Trimming a taper can switch an existing bevel to a miter
- where: packages/stroke/src/tessellate/stroke.ts:108 (ribbonRuns)
- scenario: A two-leg right-angle path has two 100-unit legs and vertex widths [2, 8, 8], with the default taper threshold and a miter join. The first leg forces a bevel in the whole path. Start the trim 90 units into that leg and the CPU ribbon retests the remaining leg, whose width changes from 7.4 to 8, so it emits a miter at the same corner. The shader trim keeps the uncut bevel. Converting a trimmed stroke to an outline can therefore change a visible corner.
- evidence: read
- severity: medium
- fix: packages/stroke/src/tessellate/expandPolyline.ts, packages/stroke/src/trim/windowPolylines.ts, packages/stroke/src/tessellate/dash.ts
- size: design
- cause: join taper classified after cutting the source segments
- confidence: sure

## An inside bevel leaves gaps at the corners of a RectPath
- where: packages/stroke/src/tessellate/stroke.ts:148 (strokePolylines), packages/stroke/src/tessellate/stroke.ts:191 (ribbonAligns)
- scenario: Give a 100×50 rectangle a 4-unit inner stroke with a bevel join. The fast path puts the centerline corner at (2, 2), so its bevel from (0, 2) to (2, 0) leaves a triangular gap inside the original rectangle. An equivalent closed polygon takes the centered ribbon and inside-clip path, which includes that corner. Both represent the same shape and request the same alignment. Round joins also leave a gap on the shifted rectangle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shifted rectangle assumes a full outside corner
- confidence: sure

## Files read

packages/stroke/src/tessellate/insets.ts
packages/stroke/src/tessellate/metric.ts
packages/stroke/src/tessellate/nib.ts
packages/stroke/src/tessellate/ribbon.ts
packages/stroke/src/tessellate/ribbonRings.ts
packages/stroke/src/tessellate/ribbonWindow.ts
packages/stroke/src/tessellate/stroke.ts

<!-- done: 5 findings, files read: 7 -->
