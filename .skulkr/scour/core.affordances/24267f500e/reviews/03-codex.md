## Outline regions always beat overlapping point and rect regions in the same affordance
- where: packages/core/src/affordances/hitAffordanceRegions.ts:99 (regionDistance2)
- scenario: Declare a point handle over a path outline in one affordance and press one pixel off both the handle center and the outline, within both hit radii. The outline receives distance zero and takes the press even when it is farther from the pointer than the handle, contrary to the nearest-region rule.
- evidence: read
- severity: medium
- size: function
- cause: constant zero outline distance
- confidence: sure

## The region type accepts built-in paint that the layer silently discards
- where: packages/core/src/affordances/types.ts:116 (AffordanceRegion)
- scenario: Supply an annulus shape with square paint or a point shape with annulus paint while building a custom handle. Both combinations typecheck, but the layer silently skips the paint and still registers the hit area. The type should reject the incompatible pair.
- evidence: read
- severity: medium
- fix: packages/core/src/affordances/composeAffordanceLayer.ts
- size: design
- cause: independent shape and paint unions
- confidence: sure

## The minimum rotation band narrows to under four pixels outside a square corner
- where: packages/core/src/affordances/hitAffordanceRegions.ts:197 (annulusSemiAxes)
- scenario: Select a 100×100 square at 1× zoom with the rotation handle's default 24 px band. The clamped outer circle has radius 74 px, but a corner is already 70.71 px from the center. Along the outward diagonal the hit band lasts only 3.29 px past the cutout instead of the documented 24 px minimum.
- evidence: read
- severity: medium
- size: function
- cause: axis-only clamp ignores the cutout corners
- confidence: sure

## A visible fillet widget loses its hit target when anchor chrome is disabled
- where: packages/core/src/affordances/pathAnchors.ts:234 (extensionParts)
- scenario: In path edit, hide path-edit.anchors and leave path-edit.fillets shown. The fillet extension's marks check the fillets cap and still draw, while the hit walker rejects the whole extension-part affordance by the anchors cap before consulting the widget's own cap. Pressing the visible widget cannot start its fillet action.
- evidence: read
- severity: medium
- fix: packages/core/src/affordances/hitAffordanceRegions.ts, packages/core/src/affordances/composeAffordanceLayer.ts
- size: design
- cause: extension parts inherit the anchor visibility gate
- confidence: sure

## The debug overlay shows fillet hitboxes for widgets culled at the current zoom
- where: packages/core/src/affordances/pathAnchors.ts:236 (extensionParts)
- scenario: Zoom out on a path until two fillet widgets crowd each other and enable hitbox debugging. Drawing and picking call filletWidgets with the view scale and cull crowded widgets, but the layer's debug walk obtains extension regions without scale and records boxes for the culled widgets.
- evidence: read
- severity: low
- fix: packages/core/src/affordances/types.ts, packages/core/src/affordances/composeAffordanceLayer.ts
- size: function
- cause: view scale available only to the hit enumerator
- confidence: sure

## Composed layers drop the region's routing kind
- where: packages/core/src/affordances/composeAffordanceLayer.ts:92 (composeAffordanceLayer)
- scenario: Register a composed layer with a handle whose region declares hitKind 'anchor:3', and bind to that kind as when the same affordance is passed through buildAffordanceAt. The composed hit carries scratch, cursor and claim fields but no kind, so layerAffordance emits layer:<id> and the binding fails to match.
- evidence: read
- severity: medium
- size: line
- cause: region discriminator omitted from layer claim
- confidence: sure

## A clipped annulus stroke uses different boundaries for its two sets of edges
- where: packages/core/src/affordances/annulusPaint.ts:54 (annulusCommands)
- scenario: Draw a stroked ring whose rectangular cutout crosses the outer ellipse between sampled vertices. The ellipse pieces stop at the chord/rectangle intersection, but the rect pieces end at the analytic ellipse. The rect strokes extend past the polygon outline and the two contours do not meet at a shared endpoint. The renderer also treats the two pieces as open ends, so joined stroke corners are rendered as caps.
- evidence: read
- severity: low
- size: function
- cause: independently clipped open contours with inconsistent outer geometry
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

<!-- done: 7 findings, files read: 8 -->
