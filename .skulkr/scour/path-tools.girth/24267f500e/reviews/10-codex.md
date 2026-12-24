## The hover grip stays on the old edge after a stroke width change
- where: packages/path-tools/src/girth/girthActions.ts:117 (refocused)
- scenario: Hover the edge of a straight stroke, then double its width from the inspector or undo a width edit while the pointer stays still. The anchors compare equal, so the grip stays at the old edge while the width marks update. The grip should move to the current edge or disappear.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grab validity depends only on anchor positions
- confidence: sure

## A stationary release can commit the wrong Alt mode
- where: packages/path-tools/src/girth/girthActions.ts:213 (dragAction)
- scenario: Drag an edge with Alt held, release Alt while holding the pointer still, then release the pointer. The last one-sided sample is committed and used for replay even though pointer-up reports symmetric mode.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: release resampling compares coordinates only
- confidence: sure

## Width markers lag view-only zoom on screen-width strokes
- where: packages/path-tools/src/girth/useGirthTool.ts:54 (useGirthTool)
- scenario: Hover a stroke with a screen-pixel base width and a width point with one side inheriting that base, then zoom without moving the pointer. The overlay transforms the cached world-space half-width at the new zoom, so the inherited side and any retained grab no longer meet the rendered edge.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/girthActions.ts, packages/path-tools/src/girth/girthOverlay.ts
- size: design
- cause: cached screen-length resolution follows scene content only
- confidence: sure

## The fixture draws its marks at the original view after zoom
- where: packages/path-tools/src/girth/girthTool.fixture.tsx:59 (setup)
- scenario: Call zoom or setScale and then inspect marks or bounds. Gestures use the changed view while marks and bounds use VIEW, so assertions cannot compare the geometry as drawn at the zoom they exercise.
- evidence: read
- severity: low
- fix:
- size: line
- cause: draw helpers capture the initial view constant
- confidence: sure

## A nearly tangential drag can erase a width asymmetry
- where: packages/path-tools/src/girth/girthActions.ts:157 (widthsAt)
- scenario: Start on the right edge of a horizontal stroke whose endpoint has left 2 and right 8. Drag along the edge with no normal movement. The symmetric path writes full width 16, enlarging the left side from 2 to 8 even though the grabbed edge never moved.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: every move rewrites the width regardless of normal displacement
- confidence: sure

## A cap hit uses the wrong screen scale for grab reach
- where: packages/path-tools/src/girth/widthEdit.ts:147 (widthEdgeAt)
- scenario: On a horizontal butt-capped line of width 4 with view scale x=4 and y=1, hover four world units past the end at the height of the right edge. The edge helper reports a gap of four along x, but girth scales it along the y normal and accepts it within six pixels. The mouse is sixteen screen pixels from the stroke.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: cap gap treated as a normal-only distance
- confidence: sure

## Alt-click can miss a displayed width line under nonuniform zoom
- where: packages/path-tools/src/girth/widthEdit.ts:227 (widthPointNear)
- scenario: On a diagonal line with a wide set width point, scale x by 4 and y by 1. A pointer five screen pixels from the middle of the displayed cross-stroke line can measure over ten pixels from its world-orthogonal projection on that line. Alt-click misses even though the screen distance is within the six-pixel reach.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nearest point projected in world space before measuring in screen space
- confidence: sure

## A crossing segment supplies another anchor's width marker
- where: packages/path-tools/src/girth/widthEdit.ts:209 (drawnWidthsOf)
- scenario: A compound path has a width-20 anchor exactly on the centerline of a different width-4 subpath. The other subpath's edge is two units away and the anchor's own edge is ten away. The marker and Alt-click reach use the other subpath's width.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: global edge search has no anchor or segment constraint
- confidence: sure

## A close return of the same subpath can divert an edit to the wrong anchor
- where: packages/path-tools/src/girth/widthEdit.ts:157 (widthEdgeAt)
- scenario: A long segment passes within three pixels of an anchor on a later leg of the same hairpin. Hover halfway along the long segment at its edge, where both of its own endpoints are far away. The search can grab the nearby return-leg anchor instead of inserting on the hit segment.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: Euclidean anchor search covers the entire subpath
- confidence: sure

## The round-cap grab marker appears on the side of the stroke
- where: packages/path-tools/src/girth/girthActions.ts:300 (createGirthActions)
- scenario: Hover the tip of a horizontal round-capped stroke. The stroke-edge hit accepts the tip using radial distance, but the grab dot is placed one half-width vertically from the endpoint, a quarter turn away from the point the user hovered.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: hover reconstructs cap contact from the side normal
- confidence: sure

## A drag overwrites inspector edits made after the press
- where: packages/path-tools/src/girth/girthActions.ts:129 (commit)
- scenario: Begin dragging a stroke, change its paint through the inspector or a second scene controller, then finish the drag. The drag builds the full replacement data from the press snapshot. The setData op records the newer data for undo but replaces its paint with the old paint at commit.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts
- size: design
- cause: commit replaces node data from the press snapshot
- confidence: sure

## A miter corner's width marker stops short of the outline
- where: packages/path-tools/src/girth/girthOverlay.ts:49 (createGirthOverlay)
- scenario: Give a right-angle miter corner a full width of 20. The marker advances ten units along the unit bisector on either side, but the actual miter intersects that axis about 14.1 units from the anchor. The marker stops inside the ribbon and Alt-click can miss its end at close zoom.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts
- size: design
- cause: segment half-width used as distance along the corner bisector
- confidence: sure

## A stroke can become locked during a drag and still be edited
- where: packages/path-tools/src/girth/girthActions.ts:220 (dragAction)
- scenario: Start moving an unlocked stroke's width, lock the stroke or its parent through the scene while the pointer is held, then release. Eligibility was checked only when taking the grip, and the commit sends replacement ops for the cached target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target eligibility is not rechecked before commit
- confidence: likely

## Cancel can restore markers for a removed stroke
- where: packages/path-tools/src/girth/girthActions.ts:217 (dragAction)
- scenario: Delete the stroke through another scene controller while dragging it, then cancel. The scene listener leaves the live focus alone, and cancel replaces it with resting markers calculated from the original target. With no subsequent scene change, the deleted stroke's markers remain.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation restores the press snapshot without checking the scene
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

<!-- done: 14 findings, files read: 9 -->
