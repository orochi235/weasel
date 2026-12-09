## A neighboring corner can block a fillet with a radius it cannot draw
- where: packages/path-tools/src/fillet/cornerRadii.ts:20 (withCornerRadii)
- scenario: On a 100×20 rectangle, give the top-right corner a stored radius of 100 through path geometry and leave the top-left sharp. The top-right draws a cut of 20 because of the short vertical edge. Setting the top-left radius to 10 stores zero because maxTrim subtracts the neighbor's requested 100 from the shared horizontal edge. Both cuts fit with room to spare.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/corners.ts
- size: function
- cause: available room subtracts the stored request instead of the neighbor's effective cut
- confidence: sure

## A sharp corner can stay sharp when cycling its shape with a selected neighbor
- where: packages/path-tools/src/fillet/filletCommands.ts:74 (changeCorners)
- scenario: On a 100×100 square, give one corner radius 100 and leave its neighbor sharp. Select both and run Next fillet shape. The sharp corner requests zero because its original maxTrim is zero. It stays sharp even though both corners are being edited and could share the edge under the proportional allocation used for selected targets.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/cornerRadii.ts
- size: function
- cause: default radius is computed before clearing the selected targets for joint allocation
- confidence: sure

## Dragging a fillet to zero can reveal its old radius again at an explicit closing anchor
- where: packages/path-tools/src/fillet/cornerRadii.ts:22 (withCornerRadii)
- scenario: Build a square with a final line back to its first point before closing, and store a bevel radius of 10 on that final line's endpoint. Geometry reads the endpoint spec as a fallback for the first corner. Drag the first corner's widget outward to zero. The helper writes a zero spec at the first index and leaves the endpoint spec in place. Geometry ignores the zero spec and falls back to the old radius of 10, so the drag cannot make that corner sharp.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/corners.ts, packages/path-tools/src/fillet/editFillet.ts, packages/path-tools/src/fillet/filletCommands.ts, packages/path-tools/src/fillet/filletControls.ts, packages/path-tools/src/fillet/filletWidgets.ts
- size: design
- cause: fillet editing addresses raw indices while corner expansion aliases the closing endpoint
- confidence: sure

## A fillet drag commits the last move position and drops a newer release position
- where: packages/path-tools/src/fillet/editFillet.ts:136 (editFilletAction)
- scenario: Drag a corner inward with the last pointermove 10 world units along the bisector and release 20 units along it before another move is delivered. The dispatcher passes the release coordinates to onEnd. The action ignores them and stores the radius corresponding to 10 units. Last-operation replay uses that same stale trim.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commit ignores the release sample
- confidence: sure

## Dragging past an already saturated fillet creates an undo entry with no radius change
- where: packages/path-tools/src/fillet/editFillet.ts:138 (editFilletAction)
- scenario: On a 100×100 square with one bevel already at its 100-unit limit, drag that widget farther inward and release. The clamped corner spec is identical, but the new path reference passes the commit guard and applyEdit emits reshape ops. Undo should still reach the preceding actual edit.
- evidence: read
- severity: low
- fix: packages/path-tools/src/fillet/cornerRadii.ts
- size: function
- cause: identity check on a helper that always allocates for a nonempty target list
- confidence: sure

## Fillet controls can hide disagreement between selected corners
- where: packages/path-tools/src/fillet/filletControls.ts:81 (filletControlsState)
- scenario: Select one square corner and another corner with a finite curvature parameter of 4, both with positive radii. Their actual parameters are Infinity and 4. Both are clamped to 4 before the agreement test, so the curvature control shows a shared value instead of mixed. The radius control also reports agreement for radii such as 10.001 and 10.004 because it rounds both to 10 before comparing them.
- evidence: read
- severity: low
- fix:
- size: function
- cause: display formatting precedes mixed-value detection
- confidence: sure

## Fillet glyphs can face sideways from their anchors under unequal axis scales
- where: packages/path-tools/src/fillet/filletWidgets.ts:97 (filletWidgetCommands)
- scenario: Draw a sharp right-angle corner with a diagonal bisector at view scales x=4 and y=1. Its widget center is displaced in screen space in the inverse-transformed normal direction, with component magnitudes in a 1:4 ratio. The glyph is oriented toward the anchor using the forward-transformed bisector, with component magnitudes in a 4:1 ratio. The cut corner of the glyph should point from its actual screen center toward its anchor.
- evidence: read
- severity: low
- fix:
- size: line
- cause: orientation uses a transformed bisector instead of the screen vector from widget to anchor
- confidence: sure

## Files read

packages/path-tools/src/fairing/fairing.tsx
packages/path-tools/src/featurePresets.ts
packages/path-tools/src/fillet/cornerRadii.ts
packages/path-tools/src/fillet/editFillet.ts
packages/path-tools/src/fillet/filletCommands.ts
packages/path-tools/src/fillet/filletControls.ts
packages/path-tools/src/fillet/filletWidgets.ts

<!-- done: 7 findings, files read: 7 -->
