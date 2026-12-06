## A clipped stroke loses zero-length subpaths at its window boundaries
- where: packages/stroke/src/trim/clipWindow.ts:38 (clipWindow)
- scenario: A round-capped path `M0 0 L0 0 M10 0 L100 0` with trim `{}` loses the dot at (0, 0). The length span starts in the second run, and the window starts in the gap after the dot's ribbon. The normal trimmed tessellator walks back over adjacent zero-length subpaths and draws the dot. On a wholly zero-length path the clipped renderer also drops the dot with no trim, since it passes `{}` and the span is null.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: window bounds use only runs selected by the positive-length span
- confidence: sure

## Rebuilt trim ends drop round and square dash dots
- where: packages/stroke/src/trim/clipWindow.ts:118 (drawSpan)
- scenario: Stroke `M0 0 L100 0` with round caps, dash `[0, 10]`, trim `{ start: 0.18, end: 0.22 }`, and seam 2. The overlapping end slices disable the shader body. The dot at x=20 has equal first and last lengths, so it gets no expanded geometry and both cap calls fail to find a positive-length chord. The trimmed stroke should show the dot at x=20.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: end reconstruction assumes every painted dash has a chord
- confidence: sure

## A zero-seam clip retains the miter at a newly cut endpoint
- where: packages/stroke/src/trim/clipWindow.ts:63 (clipWindow)
- scenario: Clip `M0 0 L10 0 L10 10` at `{ end: 0.5 }` with a miter join, butt cap and the default seam of zero. The shader includes the join whose vertices all have length 10, so the miter protrudes past the endpoint. Tessellating the same trim gives a horizontal line ending with a butt at x=10.
- evidence: read
- severity: low
- fix: packages/stroke/src/trim/clipRibbon.ts
- size: function
- cause: inclusive shader bounds keep a join exactly at a cut without an end slice
- confidence: sure

## Recomputing symmetric vertex widths leaves the previous sideways offset
- where: packages/stroke/src/tessellate/vertexWidths.ts:79 (populatePolylineWidths)
- scenario: On a two-point line with anchor indices 0 and 1, populate widths with `[{ left: 1, right: 5 }, { left: 1, right: 5 }]`, then repopulate the same polyline after editing both widths to 6. The new widths are 6, but the offsets still contain 2, so expansion still puts one edge 5 units away and the other 1 unit away instead of putting both 3 units away.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the symmetric update leaves an old offsets array attached
- confidence: sure

## Native trim export discards zero-length subpaths within a visible span
- where: packages/stroke/src/trim/trimmedPath.ts:43 (trimmedPath)
- scenario: Export `M0 0 L10 0 M20 20 L20 20 M30 0 L40 0` with a round cap and trim `{}` through the native SVG stroke path. Native trim reconstruction skips the middle run, so the exported path cannot draw the dot at (20, 20). The normal trimmed tessellator includes that run and emits the dot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native run writing filters out degenerate subpaths regardless of span membership
- confidence: sure

## Trim window precision collapses short runs after a long subpath
- where: packages/stroke/src/trim/clipRibbon.ts:145 (clipRibbon)
- scenario: Build a ribbon from `M0 0 L40000000 0 M0 10 L0.5 10`, then clip it with the default seam and `{ start: { length: 40000000.125 }, end: { length: 40000000.375 } }`. The second subpath starts at ribbon length about 40002441.406, where float32 spacing is 4 units. Both of its endpoint tags and both shader window limits round to 40002440, so the inclusive clip draws the full short line instead of its middle half. The gap keeps subpaths apart but cannot distinguish stations inside the short run.
- evidence: read
- severity: low
- fix: packages/stroke/src/trim/clipWindow.ts, packages/renderer/src/draw/clippedTrim.ts
- size: design
- cause: absolute cumulative lengths and window limits share float32 precision
- confidence: sure

## A sync before the initial stamp can label benchmark timings with the wrong commit
- where: packages/stroke/src/wideStrokeUnion.bench.ts:50 (benchmark setup)
- scenario: A fleet benchmark verifies the marker and files for commit A, then another fleet job syncs commit B before the first `treeStamp` read. The benchmark stores B's stamp as its baseline while retaining A in `sha`. The per-case stamp checks now accept B and the benchmark appends records labeled A despite the intervening sync.
- evidence: read
- severity: low
- fix:
- size: function
- cause: commit verification and initial sync stamp are read in the wrong order
- confidence: sure

## Rebuilding a trim end can throw on a nearly coincident last point
- where: packages/stroke/src/trim/clipWindow.ts:182 (sliced)
- scenario: Clip `M0 0 L10 0 L10 0.0000000001` with `{ start: 0.7 }` and seam 2. The head slice reaches the run's end. Its last station selects the final chord, whose length is below EPS, and returns null because there is no later chord. The slice dereferences null even though it contains several units of drawable line.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint sampling only searches forward for a usable chord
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
<!-- done: 8 findings, files read: 10 -->
