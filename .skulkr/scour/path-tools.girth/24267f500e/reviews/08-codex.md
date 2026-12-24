## Hover markers stay on the old edge after undo changes the width
- where: packages/path-tools/src/girth/girthActions.ts:117 (refocused)
- scenario: Widen an existing anchor, hover its widened edge, then undo without moving the pointer. The crossbar is rebuilt for the restored width, but the grab marker stays on the widened edge because the anchors have not moved. The marker should reflect the current hit or disappear if the edge is now out of reach.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/girthActions.ts
- size: function
- cause: grab validity checked only against anchor coordinates
- confidence: sure

## A width crossbar can take its dimensions from a different subpath
- where: packages/path-tools/src/girth/widthEdit.ts:210 (drawnWidthsOf)
- scenario: Give one compound path two horizontal open subpaths with matching endpoints in x, at y=0 and y=10, and set their widths to 4 and 20 respectively. The thick subpath's edge passes through the thin subpath's anchor, so the nearest-edge query returns the thick subpath's half-widths. The thin anchor displays a 20-unit crossbar and Alt-click can clear it outside its intended 4-unit crossbar.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts, packages/stroke/src/strokeEdge.ts
- size: design
- cause: querying the nearest outline instead of resolving widths at the named anchor
- confidence: sure

## Alt-click can miss a width crossbar within screen reach
- where: packages/path-tools/src/girth/widthEdit.ts:227 (widthPointNear)
- scenario: For a width-20 crossbar through the origin with normal proportional to (1,1), use view scale (4,1) and click at world (0.25,-4), with a reach of 6 px. The marked line is about 4.1 px away on screen, but the world projection gives a point more than 8 px from the click on screen, so the width is not cleared.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts
- size: function
- cause: world-space projection followed by a screen-space distance test
- confidence: sure

## A trim can block Girth on a rounded corner that is still drawn
- where: packages/path-tools/src/girth/widthEdit.ts:116 (edgeAt)
- scenario: On a large rectangle with a radius-30 rounded corner, set a stroke trim that leaves that corner fully drawn. Hover the edge midway around the corner at unit zoom. The edge query already windows the rounded outline by the trim and finds the corner, but the extra check compares its centerline point to the unrounded path and rejects it when it is more than 1 px away.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/widthEdit.ts
- size: function
- cause: duplicate trim check against the pre-fillet path
- confidence: sure

## The grab marker jumps off a square cap's edge
- where: packages/path-tools/src/girth/girthActions.ts:300 (createGirthActions)
- scenario: Hover at (103,4) on a horizontal stroke ending at (100,0) with width 8 and square caps. The edge hit accepts the point because the side extends to x=104, but the hover marker is placed at (100,4), back at the centerline endpoint's x. The marker should indicate the edge point being grabbed.
- evidence: read
- severity: low
- fix: packages/path-tools/src/girth/girthActions.ts, packages/stroke/src/strokeEdge.ts
- size: design
- cause: hit centerline projection reused as the edge projection
- confidence: sure

## Zoom leaves a screen-width stroke's Girth marks at the old width
- where: packages/path-tools/src/girth/useGirthTool.ts:69 (useGirthTool)
- scenario: Set one side of an anchor on a stroke with width { px: 12 }, leaving the opposite side unset. Move off the edge and zoom from 1× to 2× without hovering the stroke again. The unset side should still be 6 px wide, but the crossbar projects its cached 6 world units as 12 px because focus is resolved only on scene changes or a new action.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/useGirthTool.ts, packages/path-tools/src/girth/girthOverlay.ts
- size: design
- cause: view-dependent widths stored in scene-dependent focus
- confidence: sure

## A width drag can overwrite newer stroke data
- where: packages/path-tools/src/girth/girthActions.ts:221 (dragAction)
- scenario: Begin widening an anchor, change the same node's stroke color through the host while the pointer is held, then release the drag. The commit builds the replacement from the node and stroke captured at press, restoring the old color along with the width change. The new color should survive the width edit.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/girth/girthActions.ts, packages/path-tools/src/girth/widthEdit.ts
- size: design
- cause: whole-node data replacement based on the press snapshot
- confidence: sure

## Fixture overlay snapshots ignore fixture zoom
- where: packages/path-tools/src/girth/girthTool.fixture.tsx:59 (setup)
- scenario: Call zoom(2) or setScale({ x: 2, y: 1 }) and then marks(). The action deps use the changed view but marks() still draws using VIEW, so a test checking screen marker positions sees the wrong scale.
- evidence: read
- severity: low
- fix: packages/path-tools/src/girth/girthTool.fixture.tsx
- size: line
- cause: overlay fixture renders with the initial view constant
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

<!-- done: 8 findings, files read: 9 -->
