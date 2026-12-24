## An inset at a self-crossing can shift the ribbon's measured lengths
- where: packages/stroke/src/trim/clipRibbon.ts:179 (runStart)
- scenario: Build a ribbon with a start inset of 5 on `M0 0 L10 0 L10 10 L5 0 L30 0`. The inset lands inside the first chord at (5, 0). The later vertex at (5, 0) is the only match in the search, so lengths are tagged from about 31.18 instead of 5. A trim ending at length 20 clips away the entire first part of the line, which should remain visible from length 5 to 20.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/trim.ts
- size: function
- cause: coordinate match without a distance check
- confidence: sure

## A trim ending on a dotted dash drops the endpoint dot
- where: packages/stroke/src/trim/clipWindow.ts:180 (drawSpan)
- scenario: Stroke `M0 0 L100 0` with width 4, a round cap and dash `[0, 20]`. Trim to length 40 with seam 2. The ribbon's dot at 40 fails the shader bound just below 38, and the end mesh stops iterating at the dot because its start equals the slice end. The CPU dash splitter emits the dot due exactly at the end of the 40-unit run. The leading cut has the corresponding problem because the binary search skips pieces ending exactly at the cut.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: strict interval tests applied to zero-length ink
- confidence: sure

## A zero-seam cut at a dash start loses its round or square cap
- where: packages/stroke/src/trim/clipWindow.ts:180 (drawSpan)
- scenario: Stroke `M0 0 L100 0` with width 4, round caps and dash `[10, 10]`. With the default seam, trim from length 20. The dash beginning at 20 has its cap clipped because the vertices are tagged at 20 and the lower bound is strictly greater. The end mesh exits at `p0 >= b` with both limits at 20, so the remaining dash begins with a flat face.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: empty slice also suppresses start cap
- confidence: sure

## Cutting both ends within one flattened chord shifts the dash pattern
- where: packages/stroke/src/trim/windowPolylines.ts:77 (windowPolylines)
- scenario: Use a coarse flattening that keeps one chord for `M0 0 Q50 100 100 0` and trim between parameters 0.25 and 0.75. The flattened cut lengths are 25 and 75. Both exact endpoints move to y=37.5 and the resulting run still has length 50. The phase calculation measures to the temporary tail at (75, 0), changing the phase from 25 to 12.5 even though neither cut changed the final chord length. A dash of `[20, 20]` starts inked where the original pattern at 25 was in a gap.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: phase correction uses a temporary cut endpoint as a retained vertex
- confidence: sure

## Files read

packages/stroke/src/tessellate/vertexWidths.ts
packages/stroke/src/test-seams.ts
packages/stroke/src/trim/clipRibbon.ts
packages/stroke/src/trim/clipWindow.ts
packages/stroke/src/trim/resolveTrim.ts
packages/stroke/src/trim/trimPathEnds.ts
packages/stroke/src/trim/trimSpan.ts
packages/stroke/src/trim/trimmedPath.ts
packages/stroke/src/trim/windowPolylines.ts
packages/stroke/src/wideStrokeUnion.bench.ts

<!-- done: 4 findings, files read: 10 -->
