## An inner/outer rect stroke with `vertexWidths` or a `nib` is shifted by the base width, so its varying ribbon crosses to the wrong side and nobody clips it
- where: packages/stroke/src/tessellate/stroke.ts:127 (strokePolylines), packages/stroke/src/tessellate/stroke.ts:166 (ribbonAligns)
- scenario: `{ kind: 'rect', x: 0, y: 0, width: 100, height: 50 }` stroked `{ width: 4, align: 'inner', vertexWidths: [{ … width: 20 }] }` (or `nib: { angle: 0, ratio: 0.2 }`). `strokePolylines` moves every edge in by `width / 2` = 2 through `alignedStrokeRect`, then `populateWidths` gives the ribbon per-vertex widths of up to 20 (or, with the nib, a different width on each edge). Where a vertex is 20 wide, the centered ribbon reaches 10 to either side of the shifted edge, so 8 units fall outside the rect; where the nib makes an edge narrower than 4, a gap opens inside the rect's edge. `ribbonAligns` reads only `ribbonStyle(stroke).width` and returns `true`, so `pathPaint.ts:138` and `strokeToPath.ts:67` never cut the ribbon to its side. The stroke should stay inside (or outside) the rect, flush with its edge. Polygons with the same stroke are right, because they get a centered ribbon that is then clipped.
- evidence: read (strokePolylines, populateWidths in vertexWidths.ts:91, applyNib, callers of ribbonAligns)
- severity: medium
- fix: packages/stroke/src/tessellate/stroke.ts
- size: line
- cause: the aligned-rect shift assumes a uniform width; ribbonAligns ignores vertexWidths and nib
- confidence: likely

## Files read
packages/stroke/src/tessellate/insets.ts
packages/stroke/src/tessellate/metric.ts
packages/stroke/src/tessellate/nib.ts
packages/stroke/src/tessellate/ribbon.ts
packages/stroke/src/tessellate/ribbonWindow.ts
packages/stroke/src/tessellate/stroke.ts

<!-- done: 1 findings, files read: 6 -->
