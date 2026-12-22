## Drop placement starts from a different pose than the drag preview
- where: packages/editing/src/actions/move/delta.ts:137 (draggedWorldPose)
- scenario: A pickable mark has a temporary pose override, as supported by scene.overrides.hold and exercised by scenePickReads.test.ts. Start dragging it at that shown position and release over a group. captureStartPoses captures the effective pose and the drag preview translates it, but ordinary reparenting and layout gathering compose the document pose unless the override came from a caught layout reflow. The mark lands offset from the drag preview and a layout can pick a different container from the one under the shown center.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grabbed adapter substitutes captured poses only for caught reflows
- confidence: sure

## Same-layer reparent converts a higher-layer descendant into the wrong plane
- where: packages/editing/src/actions/move/commit/reparent.ts:202 (reparentOps)
- scenario: Drag an envelope on the main layer under another main-layer group. The envelope has a member on a higher layer with a different parallax map, which the scene permits. landingOps leaves both layer assignments as they are because the root already has the destination layer. landedCascadeOps nevertheless converts the member's pose into the main layer's plane and stores it on the higher layer, so the member jumps at release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: destination layer applied to riders even when the subtree keeps its existing layers
- confidence: sure

## A layout drop loses an envelope member's caught glide offset
- where: packages/editing/src/actions/move/landedDescendants.ts:57 (landedDescendantOps)
- scenario: Grab an envelope whose member is still gliding 20 pixels short of its document pose, then drop it in a layout whose commitDrop places only the envelope. The member previews from its caught location. When the envelope lands, the descendant pass applies the envelope's shift to the member's document pose and drops the member's own caught offset. The member lands 20 pixels beyond where it would end up if it continued from the caught position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: descendant shifts omit the descendant's own caught offset
- confidence: likely

## Files read

packages/editing/src/actions/move/commit/rebase.ts
packages/editing/src/actions/move/commit/reparent.ts
packages/editing/src/actions/move/delta.ts
packages/editing/src/actions/move/dragSnap.ts
packages/editing/src/actions/move/frame.ts
packages/editing/src/actions/move/gestureAdapter.ts
packages/editing/src/actions/move/index.ts
packages/editing/src/actions/move/landedDescendants.ts
packages/editing/src/actions/move/landing.ts
packages/editing/src/actions/move/layout/container.ts
packages/editing/src/actions/move/layout/dragged.ts

<!-- done: 3 findings, files read: 11 -->
