## The annulus inset erases paint next to the cutout
- where: packages/core/src/affordances/annulusPaint.ts:32 (annulusCommands)
- scenario: At unit zoom, use a circle of radius 40 centered at the origin, a cutout from (-20, -20) to (20, 20), and the documented `insetPx: 4` paint. The center of a side of the painted band should start at 20 and end at 36 because the reference specifies that the outer edge is pulled in. The implementation also expands the cutout to 24, so a point at (22, 0) in the specified painted band is clear.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inset applied to both boundaries
- confidence: sure

## An aligned annulus stroke uses the wrong side of the cutout
- where: packages/core/src/affordances/annulusPaint.ts:89 (ringContours)
- scenario: Give the rotation-band painter a stroke with `align: 'inner'`, and use a 100 × 100 square selection at unit zoom. With the default 24 px band floor and no paint inset, the cutout is wholly inside the ellipse. The renderer clips the inner stroke to the path's nonzero fill. Both boundary loops have the same winding, so the stroke at the inner boundary also paints into the selected square. It should stay on the ring side of that boundary.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hole contour wound with the outer contour
- confidence: sure

## Zooming into a shallow curve exposes an unclickable segment
- where: packages/core/src/affordances/hitAffordanceRegions.ts:281 (hitRegion)
- scenario: Edit a quadratic from (0, 0) to (10, 0) with control (5, 0.4), at 64× zoom, and press its drawn midpoint (5, 0.2). The outline hit uses the default 0.5 local-unit flatten tolerance, so the curve becomes a straight chord at y = 0. The chord is 12.8 screen pixels away, outside the default 8 px radius. The painted curve runs through the pointer and should report a segment hit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outline flattening tolerance ignores screen scale
- confidence: sure

## Hiding an edited path's scene layer in one view leaves its chrome hittable there
- where: packages/core/src/affordances/pathAnchors.ts:252 (withEdited)
- scenario: Select a path and enter anchor edit, then hide its scene layer in a secondary view while it remains selected on the shared surface. The path-edit overlay uses that view's layer gate and omits the markers. The hit path adds the edited id back after `ChromeState.selection` filters it out and still offers segments, anchors and controls. `extensionParts` also reads the edit id directly, so its parts can claim hits in that view too. The view should offer none of this path's chrome while its scene layer is hidden, even with `path-edit.anchors` enabled.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/affordanceAt.ts
- size: design
- cause: edited id bypasses per-view scene layer gate
- confidence: sure

## Shared claims accept a gesture restriction the dispatcher ignores
- where: packages/core/src/affordances/types.ts:68 (AffordanceRegionBase)
- scenario: A registered affordance author puts `claimedKinds: ['wheel']` on a region but omits `strength`. The declaration typechecks and the composed hit carries the field, but the dispatcher treats it as shared and ignores the restriction. The same combination is accepted by `LayerHit` for a hand-written hit test. A declaration supplying `claimedKinds` should require exclusive strength.
- evidence: read
- severity: low
- fix: packages/core/src/affordances/composeAffordanceLayer.ts
- size: design
- cause: claim fields declared independently
- confidence: sure

## The painted annulus boundary drifts inside its hit boundary at high zoom
- where: packages/core/src/affordances/annulusPaint.ts:10 (annulusCommands)
- scenario: Zoom a ring with zero paint inset until its outer circle has a 3,000 screen-pixel radius and pan to the middle of one of its 96 edges. The painted chord is about 1.6 px inside the analytic hit boundary at its midpoint, so a pointer a pixel inside the ellipse can grab rotation outside the painted ring. Paint and hit should agree at screen resolution as zoom changes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zoom-independent ellipse sampling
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
