## The hover marker retains the old edge after a stroke changes width
- where: packages/path-tools/src/girth/girthActions.ts:117 (refocused)
- scenario: Hover a horizontal stroke's edge, then use a keyboard undo or another control to change its width while leaving the pointer still. The refreshed focus gets new widths but keeps the old grab point because the anchors match. The overlay marks an edge that has moved and that a new press may no longer reach.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: anchor positions alone validate the cached edge
- confidence: sure

## Changing Alt before releasing at the last pointer position is ignored
- where: packages/path-tools/src/girth/girthActions.ts:213 (dragAction)
- scenario: Drag one edge with Alt held, release Alt without moving the pointer, then release the mouse. Pointerup carries Alt=false, but the coordinate-only check skips the release sample and commits a one-sided edit. With the default params the release should commit the symmetric edit, as it would if the pointer moved on release.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: release sample comparison omits modifiers
- confidence: sure

## Alt-click can clear a width point on a trimmed-away stretch
- where: packages/path-tools/src/girth/widthEdit.ts:134 (setWidthPointAt)
- scenario: Put a width point at the start of a long line, then trim away its first half. Alt-click at the original start. Drag hit testing rejects the undrawn stretch, but clear still tests the original anchor and removes its width. This can take precedence over a visible width point on a lower stroke.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clear candidates never check the trimmed span
- confidence: sure

## Alt-click can miss a width line within reach under nonuniform zoom
- where: packages/path-tools/src/girth/widthEdit.ts:227 (widthPointNear)
- scenario: Give a diagonal stroke a set width line along the 45-degree diagonal and view it at scale (4, 1). Click five world units vertically from the anchor with a six-pixel reach. The nearest point on the screen-space line is about 4.85 px away, but the world-space projection used by clear gives about 10.31 px after scaling, so the click misses.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projection and distance use different metrics
- confidence: sure

## A neighboring edge can supply an anchor's overlay width
- where: packages/path-tools/src/girth/widthEdit.ts:209 (drawnWidthsOf)
- scenario: Use a compound path with two parallel horizontal runs ten units apart. Set the first run's starting width to 4 and the second run's width to 20, with the second run spanning the first run's starting x. The first run's anchor is exactly on the second run's edge, so the global nearest-edge query supplies half-widths of 10 for the first anchor. The overlay and Alt-click hit line extend ten units each way instead of two.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: nearest outline edge stands in for anchor-local stroke geometry
- confidence: sure

## A zoom leaves width marks at the wrong size for a partly inherited pixel width
- where: packages/path-tools/src/girth/girthOverlay.ts:47 (createGirthOverlay)
- scenario: Alt-drag one edge on a stroke with width { px: 4 }, leaving the opposite edge inherited. Zoom from 1x to 2x while the pointer is off the stroke. The overlay projects its saved world-space half-width with the new view, so the opposite end shows four screen pixels from the center while the rendered inherited edge still sits two pixels away. A view-only change does not refresh the cached focus.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/girthActions.ts, packages/path-tools/src/girth/useGirthTool.ts
- size: design
- cause: draw-time scale is missing from cached width resolution
- confidence: sure

## Finishing a drag overwrites changes made to the stroke during the gesture
- where: packages/path-tools/src/girth/girthActions.ts:129 (commit)
- scenario: Start a width drag, change the same stroke's color from an inspector or a scene update, then release the drag. The commit builds the entire replacement data from the press-time node and stroke, restoring the prior color along with the width change. A drag also never rechecks whether its target became locked before release.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts
- size: design
- cause: commit writes the press-time snapshot without checking current state
- confidence: likely

## Inserting a point on an aligned stroke stores zero on the hidden side
- where: packages/path-tools/src/girth/widthEdit.ts:257 (gripAt)
- scenario: On an inner-aligned rectangle with equal stored widths on both sides, Alt-drag midway along a side to insert a width point, then switch the stroke to centered. The new point has zero width on the formerly hidden side, pinching the newly visible edge. An Alt-drag at an existing anchor preserves that side. The new anchor should inherit or interpolate its untouched width from the original path too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inserted width is inferred from the clipped outline
- confidence: sure

## Fixture overlay marks ignore the fixture's current zoom
- where: packages/path-tools/src/girth/girthTool.fixture.tsx:59 (setup)
- scenario: Call the fixture's zoom or setScale helper, then inspect marks. The drag and bounds helpers use the new view, but marks still projects its overlay at the initial scale. Tests comparing screen-space marks with zoomed stroke geometry get the wrong positions.
- evidence: read
- severity: low
- fix:
- size: line
- cause: overlay helper passes the constant view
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
