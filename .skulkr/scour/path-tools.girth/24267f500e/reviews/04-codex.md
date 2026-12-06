## Inserting a width point corrupts per-anchor colors
- where: packages/path-tools/src/girth/widthEdit.ts:213 (storedWith)
- scenario: Drag a stroke edge midway between two anchors on a path with per-anchor fill or stroke colors. Inserting the width point changes the anchor count, so withPath drops the fill colors. storedWith copies the original stroke colors back with their old length and indices. The edit should carry the old colors and interpolate the new anchor's color.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: geometry insertion remaps only vertex widths
- confidence: sure

## A top stroke without a width point blocks clearing a lower stroke's width point
- where: packages/path-tools/src/girth/girthActions.ts:138 (planClear)
- scenario: Put an ordinary 20-unit-wide stroke over a set width point on another stroke and Alt-click their overlap. widthTargetAt chooses the top stroke and planClear returns null when it finds no set width point. The click should clear the topmost eligible width point.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts
- size: function
- cause: target selection precedes width-point eligibility
- confidence: sure

## The width editor can insert an anchor on the wrong crossing branch
- where: packages/path-tools/src/girth/widthEdit.ts:174 (gripAt)
- scenario: Use one compound path with two long straight subpaths crossing, with no anchor near the intersection. Order the horizontal subpath first and drag the vertical edge at the height of the horizontal centerline. The vertical edge wins with zero gap. Its projected centerline point lies on both segments, and nearestSegmentT chooses the first of the equal-distance spans, inserting on the horizontal strand.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: edge hit discards the originating segment
- confidence: sure

## Width lines use stored offsets even when stroke rendering scales them
- where: packages/path-tools/src/girth/girthOverlay.ts:47 (createGirthOverlay)
- scenario: Set a 20-unit width at an anchor on a straight section of a closed inner-aligned stroke. The line extends 10 units on either side of the centerline, while the rendered stroke runs 20 units to the inside. A directional nib similarly shortens the drawn widths without shortening the overlay line.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/girthActions.ts, packages/path-tools/src/girth/widthEdit.ts
- size: design
- cause: overlay lacks resolved nib and alignment offsets
- confidence: sure

## Girth keeps showing an inserted anchor after undo
- where: packages/path-tools/src/girth/girthActions.ts:180 (dragAction)
- scenario: Insert a width point by dragging and then undo while Girth stays active. The scene removes that anchor, but the tool's stored focus still draws three anchors and the old cross-stroke line. Moving off the stroke only drops the grab marker, so the obsolete anchors persist until another stroke hit or tool deactivation.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/useGirthTool.ts, packages/path-tools/src/girth/girthOverlay.ts
- size: design
- cause: persistent overlay focus holds a geometry snapshot without scene invalidation
- confidence: sure

## A thin nib makes Girth move the rendered edge by only a fraction of the drag
- where: packages/path-tools/src/girth/widthEdit.ts:166 (gripAt)
- scenario: Use a horizontal path with a horizontal nib of ratio 0.04 and a 100-unit base width. Its edge is 2 world units away. Grab that edge at an existing anchor and drag outward by 8 units. Girth uses a factor of 1 and stores a half-width of 58, so the drawn edge ends up 2.32 units from the centerline instead of 10.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: positive nib factors below the cutoff are replaced with unity
- confidence: sure

## Nonuniform zoom stretches the Girth grab region past its configured pixel reach
- where: packages/path-tools/src/girth/girthActions.ts:75 (found)
- scenario: At view scale (4, 1) with a 6 px reach, press 5 world units sideways from a long vertical stroke's edge. The press is 20 screen px away but acquires a grip. The 6 px limit should hold on either axis.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts
- size: design
- cause: largest world-space extent used as an isotropic tolerance
- confidence: sure

## Girth acquires stroke edges in empty dash gaps
- where: packages/path-tools/src/girth/widthEdit.ts:84 (edgeAt)
- scenario: On a horizontal dashed stroke with butt caps and a long dash gap, drag parallel to the normal at the nominal ribbon edge in the middle of the gap. The edge helper tests a continuous undashed ribbon, so Girth inserts and edits an anchor despite there being no painted edge within reach.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: outline hit test ignores dash intervals
- confidence: sure

## Fillet controls throw during server rendering
- where: packages/path-tools/src/fillet/useFilletControls.ts:61 (useFilletControls)
- scenario: Server-render a React panel that calls the hook with an empty scene and no editing selection, for example in a server-rendered editor shell. React requires a server snapshot for useSyncExternalStore and throws instead of rendering the empty selection prompt.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing getServerSnapshot
- confidence: sure

## Girth can edit an anchor on the neighboring leg of a hairpin
- where: packages/path-tools/src/girth/widthEdit.ts:104 (widthEdgeAt)
- scenario: Make a 2-unit-wide hairpin with parallel legs 4 units apart, a long first leg, and an anchor halfway along the return leg. Drag the outward-facing edge of the first leg level with that anchor. The projected hit is 4 units from the return-leg anchor but far from either anchor on the hit leg. Girth chooses the return-leg anchor, even though it is far away along the path, and changes the wrong leg.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: nearest anchor is chosen by planar distance across all spans
- confidence: sure

## Girth grabs an invisible edge beyond a butt cap
- where: packages/path-tools/src/girth/widthEdit.ts:98 (widthEdgeAt)
- scenario: Use a horizontal 40-unit-wide stroke with a butt cap at x=100. Press at (120, 0), 20 units beyond the cap. The edge helper clamps its projection to (100, 0) and subtracts the half-width from the radial distance, returning a gap of zero. Girth acquires the endpoint despite the press being outside the 6-unit reach of any ink.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: function
- cause: endpoint distance models a round cap regardless of the painted cap
- confidence: sure

## A one-sided drag fixes the untouched side to the current base width
- where: packages/path-tools/src/girth/widthEdit.ts:204 (draggedWidth)
- scenario: Alt-drag one edge at an existing anchor whose width is unset, on a stroke with a 10-unit base width. The untouched side is stored as an explicit 5. Change the base width to 20 and that side stays at 5 instead of inheriting the new half-width of 10. The data model allows one side to retain its inherited width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resolved fallback overwrites the untouched side's inherited value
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
