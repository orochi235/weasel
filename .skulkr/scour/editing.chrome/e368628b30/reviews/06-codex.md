## The painted rotation badge extends beyond its grab region
- where: packages/editing/src/chrome/rotationBadge.ts:27 (rotationHandleCommands)
- scenario: With the stock badge, its apex is one handle size above the center and the stroke extends farther still. At the default standoff on a small rectangle, pressing the apex's outer stroke misses both the badge square (radius equal to handle size) and the rotation band.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/selectionChrome.ts
- size: function
- cause: hit extent ignores badge stroke and rotation
- confidence: sure

## Shape-following highlights fill the empty center of an unfilled rectangle
- where: packages/editing/src/chrome/shapeHighlight.ts:77 (inkCommandOf)
- scenario: Select a stroke-only rectangle with a default outer shape-following outline. The reach records filled=false and open=false. Both the dilation source and the cut fill the whole rectangle, so the highlight omits the boundary along the inside of the stroke even though that boundary borders empty canvas.
- evidence: read
- severity: medium
- size: line
- cause: path closedness is used as fill presence
- confidence: sure

## Shape-following outlines ignore an explicit null from getPose
- where: packages/editing/src/chrome/overlay.ts:235 (buildSelectionLayer)
- scenario: Construct a standalone overlay with a shapes scene and return null from getPose for a selected rectangle, as documented to skip it. The box pass skips it, but follow: 'shape' falls back to the stored pose and still draws the outline.
- evidence: read
- severity: medium
- size: function
- cause: null skip sentinel treated as missing resolver
- confidence: sure

## An inward-only stroke never occludes a masked outline
- where: packages/editing/src/chrome/outlineMask.ts:60 (occludersOf)
- scenario: Place an unfilled rectangle with an 8-unit inner stroke over a selected shape's outline so that the outline crosses the painted border. The node reports zero outset and an 8-unit inset, so the mask skips it and the outline draws through the border.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutline.ts
- size: function
- cause: zero outward reach is treated as no ink
- confidence: sure

## Masked outlines can miss occluders under nonuniform zoom
- where: packages/editing/src/chrome/outlineMask.ts:155 (createOutlineMasker)
- scenario: With view scales x=4 and y=1, a shape outline grown by 10 screen pixels can reach 10 world units beyond the top of an unstroked box. A later filled box 8 world units above that edge covers part of the ribbon on screen but falls outside the candidate area grown by 11 divided by the mean scale. With no other occluder, that ribbon stays fully visible.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutlinePass.ts
- size: function
- cause: isotropic world padding derived from mean zoom
- confidence: sure

## Shape outline widths silently saturate at the dilation shader limit
- where: packages/editing/src/chrome/shapeHighlight.ts:68 (inkOutlineCommands)
- scenario: Configure a thick solid outer selection outline whose width times device pixel ratio exceeds DILATE_MAX_RADIUS. The default path clamps to the renderer's dilation ceiling and shows a narrower outline. Giving it an explicit dash switches to a stroke command that retains the requested width.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutlinePass.ts
- size: function
- cause: dilation chosen without checking its width limit
- confidence: sure

## Shape ink lookup omits the path already resolved for a derived node
- where: packages/editing/src/chrome/shapeOutline.ts:127 (inkReachOf)
- scenario: Select a derived node constructed from painted parts, as in derivedPainter.parts.test.ts. The silhouette receives the derived path but the ink lookup omits it, so the painter cannot read the parts' ink when determining the outline reach.
- evidence: read
- severity: medium
- size: line
- cause: derived path dropped from the ink context
- confidence: sure

## An explicit trim on a solid outer selection outline is ignored
- where: packages/editing/src/chrome/shapeHighlight.ts:23 (growsInk)
- scenario: Set follow: 'shape' and outline.trim to { end: 0.5 } on a selected rectangle. With the default outer alignment and no dash, the dilation branch produces a full ring. The traced branch retains trim on its stroke command.
- evidence: read
- severity: medium
- size: line
- cause: dilation eligibility ignores trim
- confidence: sure

## Resizing a nonsquare star preview carries the outline to a different shape
- where: packages/editing/src/chrome/edgeCarry.ts:15 (edgeCarryFor)
- scenario: With a dashed selection outline and a stroked 100-by-100 built-in star, drag a side handle to double the width. The star painter keeps the 50-unit radius of its inscribed circle and recenters the star, but the preview carries the cached outline through a 2:1 horizontal stretch of the pose box.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutline.ts
- size: function
- cause: pose box map assumed to map the generated silhouette
- confidence: sure

## Files read

packages/editing/src/chrome/affordances/cornerResize.ts
packages/editing/src/chrome/affordances/rotateCursor.ts
packages/editing/src/chrome/affordances/rotationHandle.ts
packages/editing/src/chrome/edgeCarry.ts
packages/editing/src/chrome/handleCommands.ts
packages/editing/src/chrome/outlineMask.bench.ts
packages/editing/src/chrome/outlineMask.ts
packages/editing/src/chrome/overlay.ts
packages/editing/src/chrome/rotationBadge.ts
packages/editing/src/chrome/rotationHandleGeometry.ts
packages/editing/src/chrome/selectionChrome.ts
packages/editing/src/chrome/selectionPose.ts
packages/editing/src/chrome/shapeHighlight.ts
packages/editing/src/chrome/shapeOutline.bench.ts
packages/editing/src/chrome/shapeOutline.ts
packages/editing/src/chrome/shapeOutlinePass.ts

<!-- done: 9 findings, files read: 16 -->
