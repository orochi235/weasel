## Square and annulus paint accept incompatible shapes and silently disappear
- where: packages/core/src/affordances/types.ts:116 (AffordanceRegion)
- scenario: Declare a rectangular drag target with square paint using the public region type. The rectangle claims presses but paintRegion silently skips it. The shape/paint combination should be rejected by the type.
- evidence: read
- severity: low
- fix: packages/core/src/affordances/composeAffordanceLayer.ts
- size: design
- cause: independent shape and paint unions
- confidence: sure

## The minimum annulus band can disappear beside a corner
- where: packages/core/src/affordances/hitAffordanceRegions.ts:197 (annulusSemiAxes)
- scenario: At unit zoom, the rotation affordance for a 200×200 square starts with semi-axes of about 141.4. With a 24 px minimum, the clamp keeps those axes because 100 + 24 is smaller. The ellipse still meets the selection at the corners, so there is no rotation band outside the corner along its diagonal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: axis-only clearance clamp
- confidence: sure

## Visible fillet widgets stop responding when anchor chrome is hidden
- where: packages/core/src/affordances/pathAnchors.ts:234 (extensionParts)
- scenario: While editing a path, hide path-edit.anchors and leave path-edit.fillets visible. The fillet extension's marks callback still draws widgets because it checks its own id, but hitAffordanceRegions skips the entire extension affordance before reading the widget's chromeId. Pressing the visible widget cannot start a fillet drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: extension hit regions inherit the anchor visibility gate
- confidence: sure

## Debug hitboxes include fillet widgets suppressed by the view
- where: packages/core/src/affordances/pathAnchors.ts:235 (extensionParts)
- scenario: Turn on hitbox debugging and zoom out until two fillet widgets fall within the screen-space crowding threshold. The extension's marks and regionsAt omit both widgets. composeAffordanceLayer enumerates regions without the view and records both as live debug hitboxes.
- evidence: read
- severity: low
- fix: packages/core/src/affordances/types.ts, packages/core/src/affordances/composeAffordanceLayer.ts
- size: design
- cause: draw-side region enumeration omits the view
- confidence: sure

## Annulus stroke breaks at the ellipse and cutout intersections
- where: packages/core/src/affordances/annulusPaint.ts:54 (annulusCommands)
- scenario: Paint an annulus whose cutout crosses its ellipse with a thick butt-capped stroke. At each crossing the ellipse stroke ends at the sampled polygon's intersection and the rect stroke ends at the analytic ellipse's intersection. They are separate open subpaths, so even crossings where endpoints coincide get caps instead of the requested join, leaving a wedge missing at the corner.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independently clipped stroke contours
- confidence: sure

## A skewed narrow body still loses its interior to the corner hit square
- where: packages/core/src/affordances/hitAffordanceRegions.ts:147 (pointRegionFrame)
- scenario: Give a 12×100 body an x shear mapping (x,y) to (x−y,y), and put an 8 px turned corner handle at its local top-left. The x axis stays horizontal so the width clip keeps u ≤ 0, and the tall body leaves v unclipped. The interior point at local (1,3) maps into the clipped square at (−2,3), so a press inside the body grabs the corner. The outward cut should follow the transformed side.
- evidence: read
- severity: medium
- fix: packages/core/src/affordances/composeAffordanceLayer.ts
- size: design
- cause: corner clipping follows orthogonal handle axes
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
