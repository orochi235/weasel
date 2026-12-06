## Leaving the canvas with Alt or Shift held leaves the Girth grab marker visible
- where: packages/path-tools/src/girth/useGirthTool.ts:79 (useGirthTool)
- scenario: Hover a stroke edge with Alt held, then leave the canvas without releasing Alt. The move binding accepts Alt, but leave is routed with the last hover's modifiers and its binding accepts only unmodified input, so the marker stays visible off the canvas.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: modifier requirements differ between move and leave
- confidence: sure

## Girth's overlay retains deleted or undone width points
- where: packages/path-tools/src/girth/girthOverlay.ts:38 (createGirthOverlay)
- scenario: Drag halfway along a straight stroke to insert a width point, then undo while Girth remains active. The scene restores the two-anchor path, but the overlay draws the cached three-anchor focus. Moving over empty space only drops the grab marker, so the extra width point persists until a stroke is hit again or the tool is deactivated.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/girthActions.ts, packages/path-tools/src/girth/useGirthTool.ts
- size: design
- cause: focus snapshots have no scene identity or invalidation
- confidence: sure

## Rendering the fillet controls on the server throws
- where: packages/path-tools/src/fillet/useFilletControls.ts:61 (useFilletControls)
- scenario: Server-render a component that calls the exported hook with a scene and an empty selection. React's server renderer requires the third argument of useSyncExternalStore and throws without it, before the empty-selection prompt can render.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing server snapshot callback
- confidence: sure

## A Girth edge drag can edit a different subpath of the same mark
- where: packages/path-tools/src/girth/widthEdit.ts:105 (widthEdgeAt)
- scenario: In one compound mark, put a horizontal 20-unit-wide subpath at y=0 and a 2-unit-wide subpath starting at (50, 1). Keep the wide subpath's anchors far from x=50. Drag from (50, 10). The nearest edge belongs to the wide subpath, but the all-anchor distance search snaps to the narrow subpath's start and edits its width.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: edge hit loses source segment identity
- confidence: sure

## Girth can grab a stroke much farther away than its configured screen reach
- where: packages/path-tools/src/girth/girthActions.ts:75 (found)
- scenario: Use a view scale of { x: 4, y: 1 } and the default 6 px reach. Press 20 screen px outside a vertical stroke. The gap is 5 world units, which passes the 6-world-unit tolerance derived from the less zoomed axis. The stroke takes the drag even though the press is outside its screen-space reach.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts, packages/stroke/src/strokeEdge.ts
- size: design
- cause: scalar world-space tolerance under nonuniform zoom
- confidence: sure

## Adding a width point changes per-anchor colors
- where: packages/path-tools/src/girth/widthEdit.ts:213 (storedWith)
- scenario: Drag the stroke midway between two differently colored anchors. Inserting a third anchor drops the fill's vertex color array through withPath and puts back the original two-entry stroke color array through the spread of the original stroke. The fill loses its gradient and the stroke colors no longer match their anchors. The new point should interpolate the old colors, and the old anchors should retain theirs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: discarded tracked anchor origins
- confidence: sure

## The width-point overlay and clear hit area disagree with an aligned stroke's drawn edge
- where: packages/path-tools/src/girth/widthEdit.ts:153 (widthPointNear)
- scenario: Set a symmetric 20-unit width at a straight anchor on an inner-aligned polygon at 1× zoom. The ink ends 20 units inside the path, but the overlay and clear hit area span only 10 units inward and extend 10 units into the unpainted side. Alt-clicking the visible edge directly across from the anchor misses with the default 6 px reach. Nib scaling is also absent from both width-point calculations.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/girthOverlay.ts, packages/path-tools/src/girth/girthActions.ts
- size: design
- cause: stored half-widths used as drawn distances
- confidence: sure

## The Girth drag marker jumps away from the edge of a nibbed or aligned stroke
- where: packages/path-tools/src/girth/girthActions.ts:103 (edgeOf)
- scenario: Hover the middle of a horizontal 20-unit stroke with a horizontal nib of ratio 0.5. The hover marker correctly appears 5 units from the centerline. Start dragging there and the marker jumps to 10 units even before any movement. It then continues to show the unscaled distance while the preview renders the nib-scaled width.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stored half-width projected without the grip factor
- confidence: sure

## Girth barely moves a thin nib's edge in response to a full drag
- where: packages/path-tools/src/girth/widthEdit.ts:166 (gripAt)
- scenario: On a horizontal stroke of width 100 with a horizontal nib of ratio 0.04, start a midpoint drag on the visible edge at y=2 and pull to y=12. The grip substitutes a factor of 1, so it stores total width 24 and the rendered edge ends at y=0.48. The rendered edge should follow the pointer outward.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nonzero nib factor replaced by unity
- confidence: sure

## Dragging a bevel's stroke can shrink the bevel
- where: packages/path-tools/src/girth/widthEdit.ts:174 (gripAt)
- scenario: Give a rectangle's top-left corner a 30-unit bevel, then drag the stroke edge at the middle of the bevel. The hit is on the resolved diagonal near (15, 15), but insertion projects onto one of the original perpendicular sides around 15 units from the corner. That shortens the segment available for the bevel and clamps its cut to about 15 units. A stroke width edit should preserve the centerline.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: resolved edge hit reprojected onto uncut geometry
- confidence: sure

## Girth can grab a stroke through a dash gap
- where: packages/path-tools/src/girth/widthEdit.ts:84 (edgeAt)
- scenario: Draw a horizontal 100-unit stroke with width 4, butt caps, and dash pattern [10, 30]. Hover or start a drag at (25, 2), in the middle of the first gap. The edge search uses the intact centerline so it reports zero gap and inserts a width point on an invisible part of the stroke. A fully trimmed-away section is picked for the same reason.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: hit search skips visible ribbon intervals
- confidence: sure

## Girth commits the last move sample when release lands elsewhere
- where: packages/path-tools/src/girth/girthActions.ts:171 (dragAction)
- scenario: Feed a drag a move 5 units outward, then a pointer-up 10 units outward without another pointer-move. The dispatcher sends the release to onEnd with the new world position, but Girth commits the half-width derived from the 5-unit move. Replay also retains that earlier sample.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release sample ignored
- confidence: sure

## Replaying a Girth drag can use a reach the tool explicitly overrides
- where: packages/path-tools/src/girth/girthActions.ts:183 (dragAction)
- scenario: Mount Girth with reachPx 12 and start a drag 8 px from an anchor along its stroke edge. The drag changes that anchor. Set Grab reach to 3 in the last-operation panel. Replay uses 3 and inserts an anchor, while the next identical drag and the hover still take the original anchor using 12. The tool's documented reach override should govern the replay too.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/useGirthTool.ts
- size: function
- cause: replay bypasses the tool's binding override
- confidence: sure

## The fillet panel reads corner indices from a different path than the action edits
- where: packages/path-tools/src/fillet/useFilletControls.ts:41 (snapshot)
- scenario: Register a path-edit representation with a polygonal control outline whose selected corner becomes a smooth span in the stored drawing. The selection indexes the control outline and setFillets resolves that outline through the editAnchors dep. The control panel reads the stored drawing directly, so it can show the no-corner prompt and disable editing even though the action sees a selected corner.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: panel bypasses the editable representation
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
<!-- done: 14 findings, files read: 8 -->
