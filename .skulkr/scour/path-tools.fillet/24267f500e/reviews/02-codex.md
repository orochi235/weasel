## A shape-only command can resize both the selected fillet and its untouched neighbor
- where: packages/path-tools/src/fillet/filletCommands.ts:69 (changeCorners)
- scenario: On a 100-unit square with stored radii 80 on two adjacent corners, the renderer draws 50 on each. Select only one and change its shape from round to bevel. The command clamps the selected radius to 20 and the neighbor now draws at 80. The shape command should preserve both radii.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/filletCommands.ts
- size: function
- cause: shape-only edits reallocate existing radii
- confidence: sure

## A neighbor's unused requested radius prevents an adjacent fillet from growing
- where: packages/path-tools/src/fillet/cornerRadii.ts:20 (withCornerRadii)
- scenario: A path has consecutive right-angle corners A and B on a 100-unit edge, with a 100-unit edge on A's other side and a 20-unit edge on B's other side. B stores radius 100 and draws 20. Setting A's radius to 40 yields zero, even though 40 fits without changing B's drawn 20. The room lookup subtracts B's full request on the shared edge.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/cornerRadii.ts, packages/geom/src/paths/corners.ts
- size: function
- cause: reserves the neighbor's requested trim instead of its drawn trim
- confidence: sure

## A fillet drag ignores the release position
- where: packages/path-tools/src/fillet/editFillet.ts:136 (editFilletAction)
- scenario: Drag a square's widget inward, receive the last move 10 units along the bisector, then release at 20 units without another move sample. The dispatcher delivers the release point to onEnd, but the fillet commits the radius for 10 units and replays that same smaller radius. It should use the committed release point.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/editFillet.ts
- size: function
- cause: end callback commits only the previous move sample
- confidence: sure

## The fillet panel shows a round curvature for a sharp corner
- where: packages/path-tools/src/fillet/filletControls.ts:45 (FILLET_CONTROLS)
- scenario: Select a bare corner in WeaselDraw. filletControlsState omits k and marks it as unmixed, so PrefsForm substitutes the schema default of 1 and shows a round curvature. The sharp corner should show no curvature value, as the state helper documents.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/filletControls.ts
- size: line
- cause: absent curvature falls back to a numeric default
- confidence: sure

## The fillet panel shows the requested radius even when the rendered cut is smaller
- where: packages/path-tools/src/fillet/filletControls.ts:82 (filletControlsState)
- scenario: Select a corner on a 100-unit square with adjacent requested radii of 80. The visible setback is 50, but the Radius field says 80 even though its description says how far the edge is cut. The field should show the effective setback.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/filletControls.ts
- size: function
- cause: panel reads stored radius instead of the computed trim
- confidence: sure

## Different curvature parameters can appear as a uniform selection
- where: packages/path-tools/src/fillet/filletControls.ts:80 (filletControlsState)
- scenario: Select two cut corners with numeric shapes 5 and 6. Neither has a keyword and both slider values clamp to 4, so the controls report agreement in shape and curvature. The mixed selection should remain mixed even though both slider positions are past the same endpoint.
- evidence: read
- severity: low
- fix: packages/path-tools/src/fillet/filletControls.ts
- size: function
- cause: compares display-normalized values instead of actual parameters
- confidence: sure

## Fillet widgets can stack at the same point and hide the other corners' drag targets
- where: packages/path-tools/src/fillet/filletWidgets.ts:40 (filletWidgetAt)
- scenario: Edit a sharp square whose sides project to 14 times the square root of 2 pixels. The four inward bisectors take the fixed 14-pixel standoff to the same center. All four parts then have the same hit area, so a drag can only reach the winning corner. At nearby sizes the targets still heavily overlap.
- evidence: read
- severity: low
- fix: packages/path-tools/src/fillet/filletWidgets.ts
- size: design
- cause: independent fixed standoffs converge
- confidence: sure

## Handle snapping's preset documentation overstates which options are live
- where: packages/path-tools/src/featurePresets.ts:73 (createHandleSnapPreset)
- scenario: Supply a thunk and increase reachRad from 2 to 8 degrees during a handle drag. A handle 5 degrees away still does not snap, even though the preset says the thunk's settings are read every move. The extension copies reachRad into the snap session at drag start, as HandleSnapOptions documents. The preset needs to communicate that exception.
- evidence: read
- severity: low
- fix: packages/path-tools/src/featurePresets.ts
- size: line
- cause: preset documentation omits the session-fixed reach
- confidence: sure

## A fillet on the explicit closing vertex cannot be dragged back to zero
- where: packages/path-tools/src/fillet/cornerRadii.ts:18 (withCornerRadii)
- scenario: Take a closed square encoded with a final line to its starting point followed by Z, with a positive radius stored at that final line's anchor index. The geometry draws it at the start corner by falling back to the final index, but the widget edits only the start index. Dragging to zero writes a zero radius there and leaves the positive closing-index spec in place, so the old cut still draws. Both indices refer to the same rendered corner and the drag should clear its radius.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/cornerRadii.ts, packages/path-tools/src/fillet/editFillet.ts, packages/path-tools/src/fillet/filletCommands.ts, packages/path-tools/src/fillet/filletControls.ts, packages/path-tools/src/fillet/filletWidgets.ts, packages/geom/src/paths/corners.ts
- size: design
- cause: fillet edits and geometry use different corner identities at coincident closing vertices
- confidence: sure

## Widgets on curved edges use the midpoint of a hypothetical straight cut
- where: packages/path-tools/src/fillet/filletWidgets.ts:34 (cornerCutMiddle)
- scenario: Bring a cubic from (0,80) through controls (30,80) and (60,0) into (100,0), then continue vertically to (100,100). Give the junction a 40-unit bevel. The cubic's cut point is less than 40 units to the left of the anchor because that distance is measured along the curve. The bevel's midpoint is therefore to the right of the computed x of 80. The widget's anchor point drifts away from the actual midpoint as the cut grows or the view zooms in.
- evidence: read
- severity: low
- fix: packages/path-tools/src/fillet/filletWidgets.ts
- size: function
- cause: extrapolates endpoint tangents instead of using the actual cut endpoints
- confidence: sure

## Dragging a fillet farther past its cap commits an unchanged edit
- where: packages/path-tools/src/fillet/editFillet.ts:138 (editFilletAction)
- scenario: Start with a single radius-100 corner on a 100-unit square. Drag its widget farther inward and release. The helper constructs a new path whose corner is still radius 100, so current === origin is false and the action invokes applyEdit for an unchanged result. It should skip the commit when the capped specs match the original.
- evidence: read
- severity: low
- fix: packages/path-tools/src/fillet/editFillet.ts
- size: function
- cause: object identity used to detect a no-op after rebuilding corner specs
- confidence: sure

## Dragging many selected fillets repeatedly copies the full corner array
- where: packages/path-tools/src/fillet/cornerRadii.ts:18 (withCornerRadii)
- scenario: Select all corners on a traced outline with 10,000 angular vertices and drag one widget. Every pointer move runs three passes that each call withCorner once per target. Each call copies and compacts the current corner array. Even starting from an outline with no specs, the three passes together copy or fill roughly 300 million slots per move, delaying the live preview and release. Each pass should construct its corner array in one batch.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/cornerRadii.ts
- size: function
- cause: one full corner-array copy per target per pass
- confidence: sure

## Files read

packages/path-tools/src/fairing/fairing.tsx
packages/path-tools/src/featurePresets.ts
packages/path-tools/src/fillet/cornerRadii.ts
packages/path-tools/src/fillet/editFillet.ts
packages/path-tools/src/fillet/filletCommands.ts
packages/path-tools/src/fillet/filletControls.ts
packages/path-tools/src/fillet/filletWidgets.ts
<!-- done: 12 findings, files read: 7 -->
