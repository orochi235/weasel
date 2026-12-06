## Zero-seam trims retain joins from the discarded side of the cut
- where: packages/stroke/src/trim/clipWindow.ts:69 (clipWindow)
- scenario: Use a butt-capped miter stroke on M0 0 L50 0 L50 50 and trim from length 50 with the default seam of 0. The window includes station 50, where the whole prebuilt corner join is tagged. It draws the outside of the miter even though the visible path starts with a butt cap on the vertical segment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inclusive shader window keeps the old join at an exact cut
- confidence: sure

## Antialiasing a trim cut can erase zero-length dashes that are inside the trim
- where: packages/stroke/src/trim/clipWindow.ts:118 (drawSpan)
- scenario: On a 100-unit line with dash [0, 10] and round caps, trim from length 19.5 with seam 1. The dot at length 20 falls before the shader window's new start at 20.5. In the replacement span it has s0 === s1, so no geometry is expanded, and stationAt returns null on its zero-length chord. The visible dot is erased.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement geometry assumes each dash has a positive-length chord
- confidence: sure

## Replacing asymmetric vertex widths with symmetric widths leaves the old center offsets
- where: packages/stroke/src/tessellate/vertexWidths.ts:79 (populatePolylineWidths)
- scenario: Populate an anchored polyline with unequal left and right widths, then repopulate the same polyline with symmetric scalar widths. Its new widths are stored but the existing offsets remain, so expansion still draws the symmetric stroke off center.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale optional offset channel
- confidence: sure

## A full trim omits stroke dots at the beginning and end of a compound path on the shader path
- where: packages/stroke/src/trim/clipWindow.ts:41 (clipWindow)
- scenario: Use M0 0 L0 0 M0 20 L100 20 M0 40 L0 40 with round caps and trim {}. The ribbon contains both dots, but the curve span starts and ends on the middle run and the shader window excludes the outer runs' padded stations. The CPU window includes both adjacent zero-length runs and draws the dots.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: curve-span run bounds omit adjacent zero-length runs
- confidence: sure

## Native stroke export discards zero-length subpaths inside a visible trim
- where: packages/stroke/src/trim/trimmedPath.ts:43 (trimmedPath)
- scenario: Export M0 0 L50 0 M25 25 L25 25 M0 50 L50 50 with round caps and trim { start: 0.25, end: 0.75 }. The canvas tessellator keeps the middle zero-length run and draws its round dot. The exported SVG drops the middle run before writing its commands.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: positive-length check applied to complete interior runs
- confidence: sure

## Trim end mesh construction throws on a very short trailing chord
- where: packages/stroke/src/trim/clipWindow.ts:182 (sliced)
- scenario: Clip M10 0 L0 0 L0 0.0000000005 from absolute length 9.5 with seam 1. The replacement span reaches the end and is long enough to enter sliced. Its final station lands on a chord shorter than EPS, so stationAt returns null and sliced reads last.x. The stroke should draw without throwing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unchecked nullable station on a short terminal chord
- confidence: sure

## A distant earlier subpath makes precise trim cuts on a short later run jump
- where: packages/stroke/src/trim/clipRibbon.ts:145 (clipRibbon)
- scenario: Combine a 40,000,000-unit line with a separate 10-unit line near the origin. A trim that moves its start along the small line in one-unit increments quantizes both the shader window and its vertex lengths at the large global offset, where float32 spacing is four units. A one-unit end-geometry seam cannot reliably cover that error. A trim on the small line should advance smoothly regardless of the preceding line's length.
- evidence: read
- severity: low
- fix: packages/stroke/src/trim/clipWindow.ts, packages/renderer/src/shaders/trimmedRibbon.ts
- size: design
- cause: float32 storage of globally accumulated arc lengths
- confidence: sure

## Benchmark output from the previous run makes the next run lose its commit attribution
- where: packages/stroke/src/wideStrokeUnion.bench.ts:43 (module initialization)
- scenario: Run the benchmark twice from the same initially clean checkout without an armed fleet tree. The first run appends to the tracked wideStrokeUnion.bench.runs.jsonl. The second counts that output in git status, stamps sha as null, and loses commit attribution even though the measured code has not changed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: source dirtiness check includes the benchmark's own result file
- confidence: sure

## The shader path can hide an untrimmed compound stroke made entirely of dots
- where: packages/stroke/src/trim/clipWindow.ts:40 (clipWindow)
- scenario: With trim clipping enabled, draw a compound path with enough zero-length line subpaths to bypass batching, using round caps and no trim. The cached ribbon contains the dots, but the renderer passes its default whole trim {} and clipWindow returns null because the path's total length is zero. The ordinary tessellator draws the dots.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/clippedTrim.ts
- size: function
- cause: no whole-ribbon window when the path has ink but no arc length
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

<!-- done: 9 findings, files read: 10 -->
