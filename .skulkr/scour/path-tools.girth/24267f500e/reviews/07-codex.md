## The Girth grab marker stays on the old edge after a width change
- where: packages/path-tools/src/girth/girthActions.ts:117 (refocused)
- scenario: Hover the right edge of a stroke, then change its width in the inspector without moving its anchors. The width line updates but the grab dot remains at the old edge until the pointer moves. The marker should track the current edge or disappear when the old hit is invalidated.
- evidence: read
- severity: low
- fix:
- size: line
- cause: grab validity only checks anchor positions
- confidence: sure

## Releasing Alt without moving the pointer commits the last move's mode
- where: packages/path-tools/src/girth/girthActions.ts:213 (dragAction)
- scenario: Drag a stroke edge while holding Alt, release Alt and then release the pointer without moving it. The commit still writes the one-sided widths from the last move even though the release has the symmetric modifier state.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: release resampling ignores modifier changes
- confidence: sure

## One-sided insertion on an aligned stroke starts from the wrong stored widths
- where: packages/path-tools/src/girth/widthEdit.ts:257 (gripAt)
- scenario: On a closed inner-aligned stroke with explicit vertex widths, Alt-drag the middle of a straight side. The hit reports zero for the clipped side, which is saved as that side's stored width. Changing the stroke to center alignment later reveals a zero-width half at the inserted anchor even though Alt was meant to preserve the untouched half.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inverting clipped edge distances loses the hidden stored half
- confidence: sure

## A width point can borrow its displayed width from a different subpath
- where: packages/path-tools/src/girth/widthEdit.ts:209 (drawnWidthsOf)
- scenario: Use two horizontal subpaths 10 units apart, with explicit widths of 4 and 20 respectively. At an anchor on the narrow path directly on the wide path's edge, the edge query chooses the wide path's zero gap. The narrow anchor's overlay line then spans 20 units and Alt-click can clear its width outside the intended crossbar.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: nearest-edge lookup is unconstrained by anchor identity
- confidence: sure

## Alt-click can miss the visible width crossbar under uneven zoom
- where: packages/path-tools/src/girth/widthEdit.ts:227 (widthPointNear)
- scenario: Zoom the x-axis 4× and leave the y-axis at 1×. For a diagonal crossbar through the origin with ample length and direction (1,1), click at world (0,10). The click is about 9.7 screen pixels from that bar, but increasing the y compression to 0.5× puts it about 5 pixels away, within the default 6-pixel reach. The world-space projection picks (5,5), which is over 20 screen pixels from the click, so the width fails to clear.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: world-space projection followed by a screen-space distance test
- confidence: sure

## Zoom leaves pixel-width crossbars at their old world-space width
- where: packages/path-tools/src/girth/useGirthTool.ts:53 (useGirthTool)
- scenario: Touch a straight stroke with a 12 px fallback width and a width point whose opposite side inherits that width. Move away and zoom in 2×. The resting focus keeps the old world-space fallback, so the overlay doubles the inherited half on screen while the rendered stroke keeps that half at 6 px.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/girthOverlay.ts, packages/path-tools/src/girth/girthActions.ts
- size: design
- cause: focus only refreshes on scene content changes and captures scale from pointer actions
- confidence: sure

## A Girth drag can overwrite an inspector edit made while it is held
- where: packages/path-tools/src/girth/girthActions.ts:221 (dragAction)
- scenario: Begin dragging a stroke edge, then change the same node's fill through an inspector or a synced scene update before releasing. The drag commits the entire data snapshot from press time with new widths, replacing the newer fill. The commit should preserve the independent edit or cancel the stale drag.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts
- size: function
- cause: full data replacement built from the captured node
- confidence: sure

## The hover dot is off the edge at the tip of a round cap
- where: packages/path-tools/src/girth/girthActions.ts:300 (createGirthActions)
- scenario: Hover directly over the tip of a horizontal round-capped stroke of width 20. The edge hit has zero gap at the tip, but the grab dot appears 10 units perpendicular to the endpoint, on the side of the stroke. It should mark the cap location that was hit.
- evidence: read
- severity: low
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: cap hit is reconstructed using the centerline segment's side normal
- confidence: sure

## Girth can widen the wrong leg of a hairpin
- where: packages/path-tools/src/girth/widthEdit.ts:158 (widthEdgeAt)
- scenario: At unit zoom, use an open path through (0,0), (100,0), (100,8), (50,8) with a 4-unit stroke. Press on the first leg's upper screen edge at (50,2). For the default reach of 6, move the last anchor to (50,5) instead of (50,8) so it is within reach of the hit centerline at (50,0). The first leg supplies the exact edge hit, but the search selects the last anchor on the returning leg. A drag should insert on the hit leg because no anchor is nearby along that leg.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: straight-line anchor search across the entire hit subpath
- confidence: sure

## Files read

packages/path-tools/src/fillet/useFilletControls.ts
packages/path-tools/src/girth/girthActions.ts
packages/path-tools/src/girth/girthOverlay.ts
packages/path-tools/src/girth/girthTool.fixture.tsx
packages/path-tools/src/girth/index.ts
packages/path-tools/src/girth/useGirthTool.ts
packages/path-tools/src/girth/widthEdit.ts
packages/path-tools/src/groups.ts
packages/path-tools/src/handleLocks/handleLocks.tsx

<!-- done: 9 findings, files read: 9 -->
