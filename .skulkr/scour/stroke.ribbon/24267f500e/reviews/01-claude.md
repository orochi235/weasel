# Findings: stroke_3

No defects found that I would defend to a fixer. I traced and checked these, and each held:

- insets.ts: negative and closed insets. `trimPolyline` clamps negative lengths and passes closed runs through, so the same-metric path and the mixed-metric path agree.
- metric.ts: the √G closed form, the inverse of `P`, and the `worldWidthInMetric*` identities.
- nib.ts: the ellipse support width, and the coincident corner points on open and closed runs.
- ribbon.ts: cap sweep directions, the outer-vertex choice, reversal joins, and miter-limit semantics.
- ribbonWindow.ts: measured dash phase with the start inset applied to both whole and tail. Windowed runs alias source polylines, but are mapped only after phases and dash length are read.
- stroke.ts: `ribbonAligns` and `strokePolylines` agree on when a rect is shifted.

The only gap left was `strokeMetricOf` overflowing at |a| > 1e154, which no real view reaches, so I left it out.

## Files read
packages/stroke/src/tessellate/insets.ts
packages/stroke/src/tessellate/metric.ts
packages/stroke/src/tessellate/nib.ts
packages/stroke/src/tessellate/ribbon.ts
packages/stroke/src/tessellate/ribbonWindow.ts
packages/stroke/src/tessellate/stroke.ts

<!-- done: 0 findings, files read: 6 -->
