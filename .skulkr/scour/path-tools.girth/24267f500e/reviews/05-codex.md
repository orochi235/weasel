## A nearby anchor on another contour steals the width drag

- where: packages/path-tools/src/girth/widthEdit.ts:105 (widthEdgeAt)
- scenario: In a compound path, press at the middle of a long horizontal stroke segment with another contour's endpoint 4 px from that segment's centerline. With the default 6 px reach, the endpoint wins the flat anchor scan and the drag changes the other contour. The press should insert on the contour whose edge it hit.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: anchor proximity search discards contour and segment ownership
- confidence: sure

## Inserting a width point removes existing vertex colors

- where: packages/path-tools/src/girth/widthEdit.ts:213 (storedWith)
- scenario: Drag the edge midway between anchors of a path with per-anchor fill colors. The new point raises the anchor count, so withPath drops the mismatched color arrays, and storedWith restores only the stroke widths. The width edit should carry the existing colors forward and interpolate the new anchor's color.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: geometry rewrite carries only width data through insertion
- confidence: sure

## A narrow nib makes the grabbed edge lag the pointer

- where: packages/path-tools/src/girth/widthEdit.ts:166 (gripAt)
- scenario: With a broad-pen nib ratio of 0.04 on a straight run in the nib direction, an outward 10 px drag at scale 1 adds 10 to the stored half-width. The rendered edge moves only 0.4 px because gripAt substitutes 1 for the real factor 0.04. The edge should move 10 px.
- evidence: read
- severity: low
- fix:
- size: line
- cause: positive nib factors below the cutoff replaced with unity
- confidence: sure

## Girth grabs and edits empty gaps in dashed strokes

- where: packages/path-tools/src/girth/widthEdit.ts:84 (edgeAt)
- scenario: Hover or press along the side of a straight dashed stroke, in the middle of a long gap between dashes. Girth shows a grab marker and accepts the drag because nearestStrokeEdge measures the continuous ribbon. Only painted edges should be grabbable.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: edge picking ignores the rendered dash intervals
- confidence: sure

## The width guide crosses empty space on aligned strokes

- where: packages/path-tools/src/girth/girthOverlay.ts:49 (createGirthOverlay)
- scenario: Give an inner-aligned rectangle a full vertex width of 20. The guide extends 10 units across each side of the centerline, marking space outside the rectangle and ending short of the actual inner stroke. The guide should span the rendered stroke on the inside only. The same calculation overstates the span of a narrower nib.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/girthActions.ts, packages/path-tools/src/girth/widthEdit.ts
- size: design
- cause: overlay receives stored widths without the rendered edge distances
- confidence: sure

## An overlapping stroke with no width point blocks clearing

- where: packages/path-tools/src/girth/girthActions.ts:138 (planClear)
- scenario: Put a thin ordinary stroke 5 px from a visible set width point on a lower stroke and above it in render order. Alt-click the lower width point with the default 6 px reach. The upper stroke passes the ink proximity test, then fails the width-point test, so the visible point cannot be cleared at that spot. Clear should choose the topmost eligible width point under the click.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts
- size: function
- cause: target selection stops before testing for a clearable point
- confidence: sure

## Switching tools during a Girth drag restores the focus that deactivation cleared

- where: packages/path-tools/src/girth/girthActions.ts:176 (dragAction)
- scenario: Switch tools while a Girth drag is in flight, then switch back without touching another stroke. The lifecycle calls onDeactivate before cancelAll, so onEnd restores resting focus after the tool cleared it. Old width guides reappear on reactivation. Deactivation should leave the focus cleared.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/useGirthTool.ts
- size: function
- cause: cancellation unconditionally restores the captured focus
- confidence: sure

## Girth keeps showing obsolete width points after undo

- where: packages/path-tools/src/girth/girthActions.ts:180 (dragAction)
- scenario: Drag in the middle of a span to insert a width point, then undo while Girth stays active. The scene removes the inserted anchor, but the overlay retains a white dot and width guide at its old position. Moving off the stroke only drops the grab marker. The guides should reflect the current geometry of the last touched stroke.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/useGirthTool.ts, packages/path-tools/src/girth/girthOverlay.ts
- size: design
- cause: persistent overlay focus stores detached geometry with no scene invalidation
- confidence: sure

## An invalid reach option bypasses the default reach fallback

- where: packages/path-tools/src/girth/useGirthTool.ts:48 (useGirthTool)
- scenario: A caller passes NaN from parsing an empty reach input. The drag rejects the explicit param but falls back to env.reachPx(), which returns the same NaN. Dragging, hovering, and clearing all miss even on the edge. They should fall back to a valid remembered or default reach.
- evidence: read
- severity: low
- fix:
- size: line
- cause: option precedence exposes unvalidated values through the fallback
- confidence: sure

## Fillet controls throw during server rendering

- where: packages/path-tools/src/fillet/useFilletControls.ts:61 (useFilletControls)
- scenario: A React app server-renders a corner panel with an empty selection and a valid scene. React throws because useSyncExternalStore lacks getServerSnapshot. The panel can render its initial empty state from the same scene and selection snapshot on the server.
- evidence: read
- severity: low
- fix:
- size: line
- cause: useSyncExternalStore has no server snapshot
- confidence: sure

## Inserting a width point on a round fillet shrinks the fillet

- where: packages/path-tools/src/girth/widthEdit.ts:174 (gripAt)
- scenario: On a 100-unit square with a 30-unit round fillet at (0, 0), drag the stroke at the middle of that cut, near (9, 9). The point is outside anchor reach, so Girth projects it onto an original straight side and splits that side roughly 9 units from the corner. Corner resolution now clamps the 30-unit trim to the shortened segment, visibly changing the outline during a width-only edit.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: insertion projects from cut geometry onto uncut segments
- confidence: sure

## Alt-click misses the far edge of a wide inner stroke

- where: packages/path-tools/src/girth/widthEdit.ts:153 (widthPointNear)
- scenario: Put a set width of 40 at an interior anchor on a straight side of an inner-aligned rectangle, with the adjoining widths also 40. Alt-click on the actual inner edge at that anchor. The stroke passes the ink hit test, but the clear test ends its line at 20 units, so it misses by 20 with a 6 px reach. That click should clear the point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clearing measures against centered stored half-widths
- confidence: sure

## Non-uniform zoom expands Girth's grab reach along the stretched axis

- where: packages/path-tools/src/girth/girthActions.ts:75 (found)
- scenario: With view scale { x: 4, y: 1 }, point 20 screen pixels outside a vertical stroke's visible side, away from the endpoints. The gap is 5 world units and passes the 6-unit scalar reach. A 6 px grab should miss, allowing the next drag binding to handle the press.
- evidence: read
- severity: low
- fix: packages/path-tools/src/girth/widthEdit.ts
- size: design
- cause: a maximum world-space extent is used as the final screen-distance test
- confidence: sure

## The fillet panel reads the drawn curve while commands act on its edit representation

- where: packages/path-tools/src/fillet/useFilletControls.ts:41 (snapshot)
- scenario: Open a Spiro path with the Spiro edit extension and select a smooth Spiro point where its straight control polygon turns a corner. The command computes eligible corners on the control polygon, while the panel applies the same flat index to the solved curve and can show no corner selection. The panel and command should read the same editable geometry and indices.
- evidence: read
- severity: medium
- fix: apps/draw/src/ui/Fillet/Fillet.tsx, apps/site/demos/FilletPanel.tsx
- size: design
- cause: panel bypasses the path-edit representation resolver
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
