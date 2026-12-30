## A point region with a zero hit radius captures presses anywhere
- where: packages/core/src/affordances/hitAffordanceRegions.ts:190 (areaHolds)
- scenario: A consumer uses a zero-pixel hit radius for a point that should only be hittable at its center, for example by passing `hitRadius: 0` to `createPathAnchorAffordances`. All four corners coincide, so every edge test evaluates to zero and the point claims presses arbitrarily far from the anchor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: degenerate polygon passes every half-plane test
- confidence: sure

## A zoomed annulus can claim a visible strip outside its painted edge
- where: packages/core/src/affordances/annulusPaint.ts:36 (annulusCommands)
- scenario: Paint a circular annulus with no inset and zoom until its screen radius is 4,000 pixels. Pan so a point on the ring halfway between two sample angles is in the viewport. The hit ellipse extends more than two pixels past the painted chord there, so the cursor or press changes while still outside the visible ring.
- evidence: read
- severity: low
- fix: packages/core/src/affordances/hitAffordanceRegions.ts
- size: function
- cause: fixed polygon resolution paired with analytic ellipse hit testing
- confidence: sure

## An aligned annulus stroke uses the wrong side of an enclosed cutout
- where: packages/core/src/affordances/annulusPaint.ts:90 (ringContours)
- scenario: Paint a radius-50 annulus with a centered 40-by-40 cutout and an inner-aligned stroke. The cutout contour winds the same way as the ellipse under the emitted nonzero fill rule. The renderer clips the stroke to that path's fill, which includes both sides of the cutout border. The stroke should stay on the ring side of that border. With outer alignment the cutout border is clipped away entirely.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cutout contour has outer winding
- confidence: sure

## Corner clipping shifts off the body edge when a handle has standoff
- where: packages/core/src/affordances/hitAffordanceRegions.ts:144 (pointRegionFrame)
- scenario: Give a top-left handle on a 20-by-20 body an 8-pixel hit radius and a 4-pixel outward standoff along the left normal. At unit zoom a press 2 pixels left and 2 pixels above the original corner is in the handle square and outside both body edges, yet misses. The clip runs through the displaced center at x = -4 instead of the body's left edge at x = 0. Square paint is clipped at the same wrong line.
- evidence: read
- severity: low
- fix:
- size: function
- cause: body-edge clipping uses the offset handle center as the edge origin
- confidence: sure

## Segment routing ignores the configured segment reach
- where: packages/core/src/affordances/pathAnchors.ts:197 (createPathAnchorAffordances)
- scenario: Set `targets.segmentHitPx` to 16 and leave the anchor hit radius at 8. At unit zoom a press 12 pixels from the middle of a long straight segment passes `segmentUnder` in `bendSegmentAction` but never routes to its segment binding, because the outline affordance uses the anchor radius.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/affordanceAt.ts, packages/core/src/canvas/SceneCanvas/useChromeAffordances.ts
- size: design
- cause: segment and anchor hit zones share one option despite separate settings
- confidence: sure

## A view can grab anchor-edit chrome on a layer it hides
- where: packages/core/src/affordances/pathAnchors.ts:98 (createPathAnchorAffordances), packages/core/src/affordances/pathAnchors.ts:246 (extensionParts)
- scenario: Edit a path on a layer that remains in the scene but is hidden in a second view by its layer visibility. That view's chrome state drops the path from selection and the path editing overlay skips its layer. The affordance walk adds the edited id back anyway and can return its anchors, controls, or segment. Extension parts also bypass the view's layer gate. A press at one of these invisible regions can route to editing instead of the visible content.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/affordanceAt.ts, packages/core/src/canvas/deps/editAnchors.ts
- size: design
- cause: unconditional edited-id inclusion and no view layer check for edited geometry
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

<!-- done: 6 findings, files read: 8 -->
