## Shape-following overlays ignore a null pose that asks them to skip a node
- where: packages/editing/src/chrome/overlay.ts:235 (buildSelectionLayer)
- scenario: Supply a scene, follow: 'shape', and a getPose that returns null for one selected mark to skip it as the public option documents. The box and handles skip it through poseBounds, but the shape pass falls through to the stored pose and outlines it.
- evidence: read
- severity: medium
- size: function
- cause: nullish fallback conflates a skipped id with an absent resolver
- confidence: sure

## An explicit outline list disappears when the handle list is empty
- where: packages/editing/src/chrome/overlay.ts:202 (buildSelectionLayer)
- scenario: Create an outline-only layer with getSelection returning [] and getOutlineIds returning a visible mark. The early return prevents the outline pass from consulting its own list, although the two lists can be supplied separately.
- evidence: read
- severity: low
- size: function
- cause: shared early return uses the handle list
- confidence: sure

## The default ink outline fills hollow closed shapes before growing them
- where: packages/editing/src/chrome/shapeHighlight.ts:77 (inkCommandOf)
- scenario: Select a large unfilled stroked ring with follow: 'shape' and the default outer alignment. The grow and cut both treat its entire interior as ink, so the outline only follows the outside rim and never follows the inner edge of the stroke against the empty center.
- evidence: read
- severity: medium
- size: line
- cause: path closure used as a substitute for fill presence
- confidence: sure

## Shape outline width silently caps at 32 device pixels
- where: packages/editing/src/chrome/shapeHighlight.ts:68 (inkOutlineCommands)
- scenario: Set a 20 CSS pixel shape outline on a 2× display. The requested dilation is 40 device pixels, but the renderer's dilate helper clamps it to 32, giving a 16 CSS pixel outline. A dashed outline takes the tracing path and keeps the requested width.
- evidence: read
- severity: low
- size: function
- cause: single dilation pass exceeds the effect's radius limit
- confidence: sure

## Mask clips can stay at an occluder's old preview position
- where: packages/editing/src/chrome/outlineMask.ts:152 (createOutlineMasker)
- scenario: Draw a stationary outlined mark behind another mark, then move just the front mark through the supported draw-envelope preview pose without changing the committed scene. The rear mark's bounds, scale, version and override generation still match, so a cached null clip stays null when the front mark moves across the outline, or an old clip keeps cutting at the previous position.
- evidence: read
- severity: medium
- size: function
- cause: occluder preview poses are absent from the clip cache key
- confidence: sure

## Anisotropic zoom misses occluders inside the outline's screen reach
- where: packages/editing/src/chrome/shapeOutlinePass.ts:46 (createShapeOutlinePass)
- scenario: View a filled rect at scale { x: 4, y: 1 } with a 4px masked outline. A later filled rect beginning 3 world units above the selected rect intersects its 4px halo on screen. The mask search grows the selected rect by (4 + 1) divided by the mean scale, which is less than 3 world units, so the later rect never enters the mask.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/outlineMask.ts
- size: function
- cause: scalar zoom used to compute per-axis screen reach
- confidence: sure

## Inner-only strokes on hollow marks fail to mask outlines
- where: packages/editing/src/chrome/outlineMask.ts:60 (occludersOf)
- scenario: Put a hollow rectangle with an 8px inner-aligned stroke in front of another mark so its painted border crosses that mark's masked selection outline. Ink reports filled false and zero outset for an inner stroke. The occluder is skipped, leaving the selection outline visible on top of the painted border.
- evidence: read
- severity: medium
- fix: packages/editing/src/chrome/shapeOutline.ts
- size: function
- cause: zero outward reach treated as absence of stroke ink
- confidence: sure

## A collapsed skewed box can produce nonfinite selection outline vertices
- where: packages/editing/src/chrome/overlay.ts:145 (screenCorners)
- scenario: Select a rectangle with a singular transform [1, 0, 1, 0] and default outline padding. Its corners project onto a line. At vertices where adjacent edges reverse, the normals are opposite, the offset denominator is zero, and the emitted path contains NaN instead of finite chrome around the collapsed target.
- evidence: read
- severity: low
- size: function
- cause: offset-line intersection assumes two nonparallel incident edges
- confidence: sure

## Derived path outlines discard the paths' part-specific stroke information
- where: packages/editing/src/chrome/shapeOutline.ts:127 (inkReachOf)
- scenario: Select a derived mark built with pathFromParts whose open parts declare visible strokes and whose node has no fallback stroke. The derived painter paints the parts' strokes and can report their reach when given the derived path. Chrome supplies the path to nodeOutline but omits it from findShapeInk, so the open silhouette is classified as having zero reach and falls back to a box.
- evidence: read
- severity: medium
- size: line
- cause: derived path omitted from the ink context
- confidence: sure

## Traced outlines reuse an old edge when a derived mark rotates
- where: packages/editing/src/chrome/shapeOutline.ts:148 (edgeOfReach)
- scenario: Draw a stroked derived path with a dashed selection outline, then rotate the mark's pose while its dependencies and derived path object stay fixed. The silhouette is framed by the changed pose, but the cache uses the raw derived path object, so the identity shortcut returns the previous world-space edge before examining the frame.
- evidence: read
- severity: medium
- size: function
- cause: derived path cache identity omits the pose frame
- confidence: likely

## Container resize leaf poses only apply when resolving the resize root
- where: packages/editing/src/chrome/selectionPose.ts:124 (composeSelectionPose)
- scenario: Resize a nested group with a leafPoses map, then use the resolver to draw chrome for both that group and an enclosing group or a member. Resolving the resize root sees the previewed leaf positions, but resolving its parent or a leaf returns bounds from stored poses for the same members.
- evidence: read
- severity: low
- size: function
- cause: container resize overlays are applied per queried root instead of per leaf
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

<!-- done: 11 findings, files read: 16 -->
