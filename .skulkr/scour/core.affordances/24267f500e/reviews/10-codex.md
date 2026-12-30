## Hiding anchors also disables extension parts with separate visibility controls

- where: packages/core/src/affordances/pathAnchors.ts:245 (extensionParts)
- scenario: Set `path-edit.anchors` hidden and leave `path-edit.poise` enabled while editing a path with a poise marker. The affordance walk skips the entire extension-parts affordance before reading the part's id, and the editing overlay also returns before drawing extension marks. A part with its own visibility rule should still show and take a press as documented.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathEditingOverlayLayer.ts
- size: function
- cause: parent visibility gate overrides part visibility
- confidence: sure

## Aligned annulus strokes use the wrong side of an enclosed cutout

- where: packages/core/src/affordances/annulusPaint.ts:89 (ringContours)
- scenario: Paint an ellipse with semi-axes 100 and 80, a centered 60 by 40 cutout, and a 2 px inner-aligned stroke. The ellipse and cutout are wound in the same direction and emitted with nonzero fill. The renderer uses that path as the alignment mask, so the stroke at the cutout extends into the hole as well as the ring. With outer alignment the cutout stroke disappears. The hole should be outside the alignment mask.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hole contour has the outer contour's winding
- confidence: sure

## A zero resize hit radius turns the entire canvas into a resize target

- where: packages/core/src/affordances/hitAffordanceRegions.ts:190 (areaHolds)
- scenario: Set the documented SceneCanvas option `selectTool.handleHitRadius` to 0 and select a rectangle. Every handle produces four coincident vertices. Each edge test returns true for every pointer position, so a press far from the selection routes as the nearest resize handle. A zero-size hit square should never claim a point away from its center.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: degenerate polygon passes every half-plane test
- confidence: sure

## Zoomed annulus edges accept presses outside their visible paint

- where: packages/core/src/affordances/annulusPaint.ts:10 (annulusCommands)
- scenario: Draw an annulus without an inset and zoom until its circular outer edge has a 4,000 px screen radius, with an outer arc in view. Halfway between consecutive vertices the 96-sided paint falls about 2.14 px inside the analytic boundary. A press 1 px inside the analytic boundary on that ray hits the annulus on blank canvas. The rendered and hittable edge should agree at screen-pixel scale.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed local tessellation with an analytic hit boundary
- confidence: sure

## Path editing can still claim presses in a view that hides the edited path's layer

- where: packages/core/src/affordances/pathAnchors.ts:252 (withEdited)
- scenario: Edit a path in the main canvas and hide its scene layer in a secondary CanvasView. The layer-aware ChromeState removes the path from that view's selection and the path-editing overlay skips its paint. The hit builder still receives the shared edit id and this helper adds it back, so a press in the secondary view on the path's former outline or handle reports a segment or handle hit. Extension-part hits likewise bypass the layer gate.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/affordanceAt.ts
- size: design
- cause: edit target bypasses per-view visibility filtering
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
