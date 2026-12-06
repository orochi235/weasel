## Fillet controls throw when rendered on the server
- where: packages/path-tools/src/fillet/useFilletControls.ts:61 (useFilletControls)
- scenario: Render a component using the exported hook with React's server renderer and valid scene and selection stores → React throws about the missing server snapshot instead of rendering the panel.
- evidence: read
- severity: low
- fix: packages/path-tools/src/fillet/useFilletControls.ts
- size: line
- cause: omitted server snapshot
- confidence: sure

## Inserting a Girth width point restores a misindexed stroke-color array
- where: packages/path-tools/src/girth/widthEdit.ts:216 (storedWith)
- scenario: Drag between two differently colored anchors of a stroke with per-vertex colors → the path gains an anchor but the original color array is copied back unchanged, leaving the inserted and following anchors without their correct colors. The existing anchors should keep their colors and the new one should receive the interpolated color.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts
- size: function
- cause: copies original stroke after changing anchor count
- confidence: sure

## Girth snaps to anchors on a neighboring subpath
- where: packages/path-tools/src/girth/widthEdit.ts:103 (widthEdgeAt)
- scenario: On a compound path, grab the edge at the middle of a long segment where an endpoint of a parallel subpath is 2 world units from the hit centerline and the grab reach is 6 → the endpoint on the other subpath changes width instead of a width point being inserted on the grabbed segment.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts, packages/stroke/src/strokeEdge.ts
- size: function
- cause: global Euclidean snap ignores the hit segment
- confidence: sure

## Girth's width lines show stored distances instead of the painted edges
- where: packages/path-tools/src/girth/girthOverlay.ts:47 (createGirthOverlay)
- scenario: Hover an inner-aligned polygon stroke with width 20 explicitly set at an anchor → its width line extends 10 units to both sides even though the stroke is painted only inside, at double its centered half-width. Nib strokes likewise show widths before nib scaling. The line should span the rendered stroke.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/girthOverlay.ts, packages/path-tools/src/girth/girthActions.ts
- size: function
- cause: overlay draws unresolved half-widths
- confidence: sure

## Undo leaves Girth showing the width and anchors of the undone stroke
- where: packages/path-tools/src/girth/girthActions.ts:180 (dragAction)
- scenario: Drag midway along a stroke to insert a width point, then undo without moving the pointer onto another edge → the scene restores the original two anchors but the overlay still draws the third anchor and its width line. Even hovering over empty space only removes the grab marker.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/girthActions.ts, packages/path-tools/src/girth/useGirthTool.ts
- size: design
- cause: resting focus stores geometry without tracking scene changes
- confidence: sure

## A nearby upper stroke can block clearing the visible width point
- where: packages/path-tools/src/girth/girthActions.ts:138 (planClear)
- scenario: With a 6 px reach, hover a lower horizontal stroke's edge to show a set width point at its centerline. Put a thin, unedited upper stroke parallel to it, 5 px from the centerline on the opposite side of that edge. Alt-click the lower stroke's visible anchor dot → the upper stroke wins the broad ink search and has no set point, so the click clears nothing even though the lower dot is unobstructed.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/girthActions.ts, packages/path-tools/src/girth/widthEdit.ts
- size: function
- cause: chooses stroke before testing for a clearable width point
- confidence: sure

## A thin nib makes the Girth grip jump away from the stroke
- where: packages/path-tools/src/girth/widthEdit.ts:166 (gripAt)
- scenario: Grab the end of a width-100 horizontal stroke with a horizontal nib of ratio 0.04 → the painted edge is 2 units from the centerline, but at drag start the grip is drawn 50 units away. Moving outward by 1 unit grows the rendered half-width by only 0.04 units instead of following the pointer.
- evidence: read
- severity: low
- fix: packages/path-tools/src/girth/widthEdit.ts
- size: function
- cause: substitutes a unit factor for small positive nib scales
- confidence: sure

## Invalid tool-level reach can disable Girth or let it grab from anywhere
- where: packages/path-tools/src/girth/useGirthTool.ts:48 (useGirthTool)
- scenario: Supply `reachPx: NaN` or `reachPx: Infinity` through a numeric configuration value → the drag's parameter check falls back to the environment, which returns the same invalid option. NaN makes reach comparisons fail, while Infinity removes the distance limit. The hook should fall back to a valid reach as the drag does for invalid action params.
- evidence: read
- severity: low
- fix: packages/path-tools/src/girth/useGirthTool.ts
- size: line
- cause: environment returns an unvalidated option
- confidence: sure

## Girth takes a drag in the empty gap of a dashed stroke
- where: packages/path-tools/src/girth/widthEdit.ts:84 (edgeAt)
- scenario: Give a straight stroke a dash pattern with a gap dozens of pixels long and press at the nominal side edge halfway through a gap → hover displays a grab point in empty space and dragging adds a width point there. The drag should require a painted edge within reach.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts, packages/stroke/src/strokeEdge.ts
- size: function
- cause: hit testing uses the continuous centerline before dash splitting
- confidence: sure

## Girth grabs an invisible semicircle beyond a butt cap
- where: packages/path-tools/src/girth/widthEdit.ts:98 (widthEdgeAt)
- scenario: End a horizontal width-40 butt-capped stroke at (100, 0) and press at (120, 0) with a 6 px reach → the clamped centerline hit is 20 units away and subtracting the half-width gives a zero gap, so dragging edits the end anchor even though the nearest painted edge is 20 px away.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts, packages/stroke/src/strokeEdge.ts
- size: function
- cause: endpoint radial gap ignores the cap geometry
- confidence: sure

## Girth exceeds its screen-pixel reach under uneven zoom
- where: packages/path-tools/src/girth/girthActions.ts:75 (found)
- scenario: Use a view with scale (1, 4) and a 6 px reach. Press 5 world units directly above the long straight edge of a horizontal stroke → Girth grabs it at a distance of 20 screen px. The broad world radius needs a screen-distance check before taking the edge.
- evidence: read
- severity: low
- fix: packages/path-tools/src/girth/girthActions.ts, packages/path-tools/src/girth/widthEdit.ts
- size: function
- cause: conservative world reach used as the final screen-distance test
- confidence: sure

## Adding a Girth width point can shrink an existing rounded corner
- where: packages/path-tools/src/girth/widthEdit.ts:175 (gripAt)
- scenario: Give a square polygon a round corner with a 20-unit trim and grab the stroke near the midpoint of that corner's arc at unit zoom. The projected centerline point is about 6 units down one of the sharp corner's original sides, while the original anchor is more than 6 units from the arc. Girth splits that short distance from the sharp corner and the corner resolver then clamps the trim to the shortened edge, altering the filled outline during a stroke-width edit.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts
- size: design
- cause: hit uses the rounded outline but insertion splits the unresolved polygon
- confidence: sure

## Files read

packages/path-tools/src/fillet/useFilletControls.ts
packages/path-tools/src/girth/girthActions.ts
packages/path-tools/src/girth/girthOverlay.ts
packages/path-tools/src/girth/index.ts
packages/path-tools/src/girth/useGirthTool.ts
packages/path-tools/src/girth/widthEdit.ts
packages/path-tools/src/groups.ts
packages/path-tools/src/handleLocks/handleLocks.tsx

<!-- done: 12 findings, files read: 8 -->
