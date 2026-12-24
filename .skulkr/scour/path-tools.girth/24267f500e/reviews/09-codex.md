## Releasing with a new Alt state keeps the previous drag mode
- where: packages/path-tools/src/girth/girthActions.ts:213 (dragAction)
- scenario: Drag a width point symmetrically, stop moving, then hold Alt and release at the same coordinates → the symmetric preview is committed and replay remembers the previous modifier state, although Alt at release requests a one-sided edit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: release sampling checks position only
- confidence: sure

## Scene edits leave the hover grab on the old stroke edge
- where: packages/path-tools/src/girth/girthActions.ts:117 (refocused)
- scenario: Hover a stroke edge, then change the stroke width in the inspector without moving its anchors → the cross-section updates but the grab marker stays on the old edge, even if pressing there no longer takes a grip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: anchor equality is used to validate the entire grab
- confidence: sure

## Alt-click can miss a visible cross-section within the configured screen reach
- where: packages/path-tools/src/girth/widthEdit.ts:227 (widthPointNear)
- scenario: With view scale (4, 1), a diagonal stroke and a wide symmetric width point, click 4 world units along the tangent from that anchor → the nearest point on its displayed cross-section is about 5.49 px away, but the world-space projection measures 11.66 px and misses with the default 6 px reach.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projection is made before conversion to the screen metric
- confidence: sure

## Width-point markers can take their widths from another subpath
- where: packages/path-tools/src/girth/widthEdit.ts:209 (drawnWidthsOf)
- scenario: Put two parallel horizontal subpaths 10 units apart in one stroke, give each anchor on the first a width of 8 and each on the second a width of 20 → the first anchors lie exactly on the second subpath's edge, so their cross-sections are drawn with half-width 10 instead of 4 and Alt-click uses those same incorrect extents.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: global nearest-edge query has no anchor or subpath identity
- confidence: sure

## A tangential drag can store a pinch on an edge-on nib
- where: packages/path-tools/src/girth/widthEdit.ts:257 (gripAt)
- scenario: Drag the middle of a straight stroke whose widths vary between anchors and whose nib is edge-on → the grab substitutes a factor of 1 for the zero nib factor and seeds the inserted point with the collapsed drawn width. A tangential drag can commit a zero stored width there, which becomes visible as a pinch when the nib angle changes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: collapsed drawn widths are used to seed stored widths
- confidence: likely

## Zooming changes the displayed thickness of a width point on an aligned pixel-width stroke
- where: packages/path-tools/src/girth/useGirthTool.ts:53 (useGirthTool)
- scenario: Set only the outside half-width of an inner stroke with a pixel-based base width, leaving the inside half at its fallback. With the width point displayed, zoom without moving the pointer or editing the scene → the stroke's inside edge stays the same screen distance from the path, but the cached cross-section is scaled with the view and stops at the wrong point.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/girthOverlay.ts, packages/path-tools/src/girth/girthActions.ts
- size: design
- cause: world-space widths are resolved against the last action's zoom
- confidence: sure

## Cancelling a drag can restore markers for a deleted stroke
- where: packages/path-tools/src/girth/girthActions.ts:218 (dragAction)
- scenario: Start a width drag, delete its target through the scene while the drag is active, then cancel → refocused ignores the live focus during deletion and cancellation restores the press-time target's markers. They remain until another relevant event even though the stroke is gone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancel restores a captured target without reading the scene
- confidence: sure

## A width drag overwrites intervening changes to its target
- where: packages/path-tools/src/girth/girthActions.ts:129 (commit)
- scenario: While a drag is active, change the target's stroke color through a scene action and then release the drag → the commit builds its replacement data from the node captured on press, so the old color comes back. A width edit should retain the newer color.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts
- size: design
- cause: whole-node replacement is derived from the press snapshot
- confidence: sure

## A press on a hairpin can grab a width point on the other leg
- where: packages/path-tools/src/girth/widthEdit.ts:158 (widthEdgeAt)
- scenario: Draw a hairpin from (0,0) through (100,0), (100,5), (20,5) and (0,5), with width 2 and unit zoom. Press at (20,-1) on the upper leg's edge → the lower leg's anchor at (20,5) is within the 6 px straight-line threshold and is edited, even though it is about 165 px away along the stroke and the upper leg should gain a point.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: straight-line anchor snapping across the entire subpath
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
