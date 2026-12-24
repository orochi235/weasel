# core.canvas.nodeShapes_2

**SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Agreement between user-facing paint, picking, and drawn-bounds contracts and their actual results

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 4 | 4 |

## NS2-001 — Dashed strokes can be picked through their gaps

**Location** `packages/core/src/canvas/nodeShapes/pickOutline.ts:55`  
**Severity** Medium

**Behavior.** Clicking the middle of a dash gap can select an unfilled shape, even with zero pick tolerance. A point on the centerline in a long gap passes the same distance check as a point on a visible dash.

**Evidence.** `inkCovers` passes the full outline or a single trim span to `outlineWithin` at lines 55–68. `strokeHitTest` measures distance to those segments without a dash mask (`packages/geom/src/pathHitTest.ts:92–119`). The renderer’s tessellator splits the runs using both `dash` and `dashOffset` before expanding them into painted geometry (`packages/stroke/src/tessellate/stroke.ts:70–88`).

## NS2-002 — Open, unpainted path poses have no default pick target

**Location** `packages/core/src/canvas/nodeShapes/pathPosePainter.ts:30`  
**Severity** Medium

**Behavior.** A path-posed node containing a single open segment and no fill or stroke cannot be picked on its centerline when no tolerance is supplied. The fallback painter promises to keep the outline grabbable without a fill.

**Evidence.** The painter returns the path as its silhouette and sets `filled: true`, but a missing stroke produces zero reach (`packages/core/src/canvas/nodeShapes/nodePaint.ts:19–25`). A single open segment has no filled region (`packages/geom/src/pathHitTest.ts:59–82` and `packages/geom/src/pathSubpaths.ts:85–97`). The fill check therefore fails, and the outline check requires positive reach or slop (`packages/core/src/canvas/nodeShapes/pickOutline.ts:48–57, 63–68`).

## NS2-003 — Screen-sized marker outlines can extend beyond their reported bounds

**Location** `packages/core/src/canvas/nodeShapes/strokedBounds.ts:48`  
**Severity** Medium

**Behavior.** Under a nonuniform view transform, an outlined screen-sized marker can paint beyond its reported drawn box along the axis the view shrinks most.

**Evidence.** `markerHeads` maps each head path back to world coordinates while keeping `size` in the head’s own space (`packages/stroke/src/markerHeads.ts:84–105`). `strokedBounds` pads those world coordinates by `entry.outline.width * size / 2` equally on both axes. The renderer draws that width in the head’s space and applies the placement transform (`packages/renderer/src/markerCommands.ts:61–77` and `packages/renderer/src/draw/pathPaint.ts:151–160`). The inverse stretch can make the outline’s actual world-space reach larger than the scalar padding.

## NS2-004 — Marker registration changes leave drawn bounds stale

**Location** `packages/core/src/canvas/nodeShapes/strokedBounds.ts:203` and `packages/core/src/canvas/nodeShapes/strokedBounds.ts:235`  
**Severity** Medium

**Behavior.** If bounds are computed before a custom marker is registered, the marker can appear in the renderer while repeated bounds reads still omit it. Replacing or disposing a registration can likewise leave the bounds sized for the old marker.

**Evidence.** Both drawn-bounds caches reuse their result when the geometry, stroke, scale, and screen map are unchanged. Neither cache keys on the marker registry generation, even though marker placement resolves the active entry from that registry (`packages/stroke/src/markerHeads.ts:140–150`). Registration and disposal can change the active entry independently of the stroke (`packages/stroke/src/strokeMarkers.ts:76–89`). The renderer includes `markerGeneration()` in its cache key and therefore refreshes its marker geometry (`packages/renderer/src/cache/markerCommandCache.ts:99–114`).

## Files read

- `packages/core/src/canvas/nodeShapes/strokedBounds.ts`
- `packages/core/src/canvas/nodeShapes/pickOutline.ts`
- `packages/core/src/canvas/nodeShapes/rectFallbackPainter.ts`
- `packages/core/src/canvas/nodeShapes/shapePainter.ts`
- `packages/core/src/canvas/nodeShapes/poseBox.ts`
- `packages/core/src/canvas/nodeShapes/pathPosePainter.ts`

<!-- done: 4 findings, files read: 6 -->
