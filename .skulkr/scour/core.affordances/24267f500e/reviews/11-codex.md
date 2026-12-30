## Aligned annulus strokes treat the cutout as filled
- where: packages/core/src/affordances/annulusPaint.ts:86 (ringContours)
- scenario: Paint a circular annulus with a small rectangular cutout wholly inside it and a 4 px `align: 'inner'` stroke. At the middle of a cutout edge the renderer keeps the stroke on both sides, including inside the cutout. With `align: 'outer'`, the cutout-edge stroke disappears. The inner stroke should stay on the ring side and the outer stroke should stay on the cutout side.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: same-winding nested contours under nonzero fill
- confidence: sure

## Outline hits drift from the visible curve as the view zooms in
- where: packages/core/src/affordances/hitAffordanceRegions.ts:281 (hitRegion)
- scenario: Edit a path with the quadratic `M0 0 Q5 .4 10 0` at the supported 8× zoom. At the midpoint the visible curve is 1.6 screen px above its chord. With the default 8 px segment hit radius, a press at world (5, 1.15) is within 7.6 px of the curve but misses. The hit walk flattens the whole quadratic to its chord using geom's default 0.5 local-unit tolerance, putting the press 9.2 px away. The segment hit should follow the screen-space outline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: local-space flattening tolerance for a screen-space hit
- confidence: sure

## A zero resize hit radius makes every pointer position hit a handle
- where: packages/core/src/affordances/hitAffordanceRegions.ts:190 (areaHolds)
- scenario: A SceneCanvas consumer sets the documented `selectTool.handleHitRadius` size override to 0 to remove handle grab slop. Select a normal rectangle and point anywhere on the canvas. The hit square's four vertices coincide, so every cross-product test passes for every pointer position and the nearest handle claims it. A zero-radius region should never claim points away from its anchor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero-length polygon edges satisfy every containment test
- confidence: sure

## A view can hit path-edit chrome on a layer it hides
- where: packages/core/src/affordances/pathAnchors.ts:252 (withEdited)
- scenario: Select and enter anchor editing on a path in a shared scene, then use another CanvasView whose layer gate hides the path's layer. Its ChromeState filters the path out of selection and the path editing overlay skips that layer. The shared editing id is still set, so `withEdited` adds the path back and the hit walk can return invisible anchors, controls and segments. `extensionParts` independently uses the same editing id without a layer check, so invisible extension parts can also claim a press. The view should use its layer gate for the whole path-edit hit stack.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/affordanceAt.ts, packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: edited-path fallback bypasses the per-view layer gate
- confidence: sure

## Large painted annuli leave a hittable strip outside their visible edge
- where: packages/core/src/affordances/annulusPaint.ts:39 (annulusCommands)
- scenario: Use the documented fill override with no inset on a rotation ring whose outer ellipse is circular and has a 4,000 screen-px radius, reachable by zooming in on a large selection and panning to the ring. Halfway between samples around the major axis, the painted chord is more than 2 px inside the true ellipse. A pointer 1 px inside the true ellipse, clear of the cutout, reports the rotate hit over unpainted space. With no inset, the painted edge should agree with the hit edge to screen-pixel accuracy.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed ellipse segment count independent of screen size
- confidence: sure

## Files read

packages/core/src/WeaselProvider.tsx
packages/core/src/affordances/annulusPaint.ts
packages/core/src/affordances/composeAffordanceLayer.ts
packages/core/src/affordances/hitAffordanceRegions.ts
packages/core/src/affordances/index.ts
packages/core/src/affordances/pathAnchors.ts
packages/core/src/affordances/types.ts
packages/core/src/icons.gen.ts

<!-- done: 5 findings, files read: 8 -->
