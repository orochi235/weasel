## An anisotropic zoom lets the angle knob claim presses on a shape
- where: packages/symmetry/src/guide.ts:70 (guideHandles)
- scenario: With a 45° axis, scale (10, 1), center (0, 0), reach 100 and the default 9 px hit radius, the knob lands around screen offset (725, 72.5). A tiny mark around world (72.5, 68) fits inside reach 100 and draws only about 4.5 px from the knob, so a press on the mark claims the handle. The knob's hit circle should clear the contents.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: radial distance used as screen clearance around a stretched circle
- confidence: sure

## Holding the angle during a handle drag applies the press angle instead
- where: packages/symmetry/src/handleDrag.ts:82 (createSymmetryHandleAction)
- scenario: On a unit-scale wallpaper with center (0, 0), angle 0 and spacing 120, press the step handle at (120, 8) within its hit radius and drag with the snap hold modifier. The rotate session holds its theta0, about 3.8°, so the copy direction still changes. Holding should preserve the step's original 0° direction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: snap hold is seeded with the pointer bearing instead of the handle's original bearing
- confidence: sure

## Baking a mirror misplaces the copies of a nested custom repeat
- where: packages/symmetry/src/bake.ts:147 (copySubtree)
- scenario: Put a group with a world translation copy of (+50, 0) inside a vertical mirror at x=0, and put a mark centered at x=20 in it. Live rendering places it at 20, 70, -20 and -70. After baking, the copied group's unchanged callback translates -20 to 30, leaving the -70 copy missing.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: copied world-space transforms are reused without conjugating by the outer copy
- confidence: sure

## Baking can create blank copies of derived-path marks
- where: packages/symmetry/src/bake.ts:137 (copySubtree)
- scenario: Put a connector with a box pose, a derivePath callback, and no authored path inside a mirror. Its live mirror paints the derived connector. The baked clone keeps data and pose but loses derivePath and its dependencies, leaving the mirrored connector without its path.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: subtree cloning omits the mark's geometry derivation
- confidence: sure

## Baking a symmetry group drops its dynamic clip
- where: packages/symmetry/src/bake.ts:87 (bakeInBatch)
- scenario: Supply a clipFromPose callback on the symmetry group, such as a fixed world rectangle that clips art crossing its edge. Live rendering clips both the original and mirrored subtree. Baking removes the node with the callback and exposes the clipped-away art on both sides.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: replacement group drops the source clip and its transformed instances
- confidence: sure

## The wallpaper search discards nearer points before ranking copies
- where: packages/symmetry/src/wallpaper.ts:63 (latticePoints)
- scenario: Use an axis-aligned wallpaper with spacing 0.01, row spacing 10, and an extent from (-10000, -10000) to (10000, 10000). The candidate grid is narrowed to 1025 indices per axis. It drops points on the center row such as (5.13, 0) before sorting, and keeps points from other rows at distance 10 or more even though enough closer points exist on the center row.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: candidate window is capped by index distance before world-distance ranking
- confidence: sure

## Hidden descendants can push the angle knob off the canvas
- where: packages/symmetry/src/frames.ts:68 (reachUnder)
- scenario: On a 500 px-wide canvas at unit zoom with a horizontal mirror centered at (100, 100), hide a child placed at (800, 100). The renderer skips the hidden child, but the reach calculation still counts it and sends the angle knob beyond the canvas. Hiding that child should restore access to the knob.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounds traversal ignores subtree visibility
- confidence: sure

## Angle and spacing drags can roll back unrelated scene edits
- where: packages/symmetry/src/frames.ts:42 (restorer)
- scenario: During an angle drag, another pane moves a child of the group or an app changes the group's label. Cancel or release the drag. The stored child pose and full group data from press time overwrite those edits, even though an angle preview never wrote the child pose or label.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/handleDrag.ts, packages/symmetry/src/controller.ts
- size: design
- cause: drag cleanup restores a whole snapshot without tracking preview-owned fields
- confidence: sure

## Scrolling can change the reported active center without notifying subscribers
- where: packages/symmetry/src/controller.ts:88 (subscribe)
- scenario: Subscribe to the controller to display the active group's center, then scroll its parent. The controller's read uses shown coordinates and returns the new center, but its only upstream subscription is to scene changes. The independent scroll store emits only to its own listeners, leaving the display stale.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscription omits the scroll source used by the read
- confidence: sure

## Installing the symmetry contribution silences an existing path symmetry provider
- where: packages/symmetry/src/controller.ts:169 (createSymmetry)
- scenario: A host provides path symmetry transforms for an ordinary path via a lower-priority dep. After installing this contribution, editing that path outside any symmetry group gets an empty list and stops moving paired anchors. The lower provider should still answer for paths this contribution does not own.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unconditional dep replacement with no delegation on a lookup miss
- confidence: sure

## A zero-length step makes the center handle unreachable
- where: packages/symmetry/src/guide.ts:197 (createSymmetryGuideLayer.hitTest)
- scenario: Set a repeat's spacing to 0. Its step and center handles occupy exactly the same screen point. Every press in their hit disk takes the step, so even pressing the exact center cannot move the group until the user changes the spacing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: coincident handles are resolved by a fixed topmost tie break
- confidence: sure

## A small square wallpaper is treated as a collapsed lattice
- where: packages/symmetry/src/wallpaper.ts:55 (latticePoints)
- scenario: Use right-angle rows, spacing and row spacing 0.00001, and a square extent of ±0.00002. At high zoom this is a visible and well-conditioned 5 by 5 lattice, but the 10⁻¹⁰ cell area fails the absolute threshold and the wallpaper draws none of its lattice copies.
- evidence: read
- severity: low
- fix:
- size: line
- cause: a world-area cutoff is used to detect linear dependence
- confidence: sure

## Changing the extent in a default spec can change unrelated groups
- where: packages/symmetry/src/group.ts:49 (symmetrySpecOf)
- scenario: Read a legacy group's spec whose data lacks an extent, change the returned extent's width to build a custom wallpaper spec, then create another group with default settings. The read shared DEFAULT_SYMMETRY.extent, so the new group's default width also changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shallow copies expose a mutable nested default
- confidence: sure

## Rotated content can send the angle knob much farther out than its drawn corners
- where: packages/symmetry/src/frames.ts:70 (reachUnder)
- scenario: Put a 200-by-2 rectangle centered at (100, 100) relative to the symmetry center and rotate it by -45°. Its farthest drawn corner is about 174 units away. Measuring the corners of its axis-aligned bounding box instead gives about 242 units and can move the angle knob offscreen even when a position just past the drawn rectangle fits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a rotated box is expanded to an axis-aligned box before measuring its corners
- confidence: sure

## A locked active group still claims presses for handles it cannot move
- where: packages/symmetry/src/controller.ts:155 (createSymmetry)
- scenario: Make a mirror active, then lock it or its layer. The guide still supplies exclusive handle hits. Dragging the center tries to set the group's pose and the scene rejects the write, while the claimed press bars other canvas interactions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: guide eligibility checks the active node's type without checking its lock
- confidence: sure

## Baking a scrolled symmetry group moves its visible original and copies
- where: packages/symmetry/src/bake.ts:98 (bakeInBatch)
- scenario: In a scene that composes frames, scroll a vertical mirror group down by 100 world units and then bake it. Its original and mirror image display 100 units above their document y before the bake. The replacement group's different id carries no scroll offset, and reparenting preserves document poses, so both jump by 100 units after baking.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/frames.ts
- size: design
- cause: group replacement preserves document coordinates but discards the shown child frame
- confidence: sure

## The affine comparison fixture can accept a NaN linear component
- where: packages/symmetry/src/pbt.fixture.ts:55 (near)
- scenario: A computed affine of [NaN, 0, 0, 1, 0, 0] compares near the identity. The linear check treats NaN as no greater than the tolerance, and the finite translations pass. A property using near to check a transform against identity can therefore accept an invalid linear component.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the linear comparison rejects only errors greater than tolerance
- confidence: sure

## A wide wallpaper extent admits lattice rows outside its thin edge
- where: packages/symmetry/src/wallpaper.ts:75 (latticePoints)
- scenario: Use square lattice directions, spacing 1000, row spacing 0.0005, and extent { x: 0, y: 0.0002, width: 1000000, height: 0.0001 }. Neither row y=0 nor row y=0.0005 lies in the extent, but both pass the y filter because the width generates a y tolerance of 0.001. Copies appear in an extent that contains no lattice points.
- evidence: read
- severity: low
- fix:
- size: function
- cause: both axes share a tolerance based on the larger extent dimension
- confidence: sure

## Files read

packages/symmetry/src/bake.ts
packages/symmetry/src/controller.ts
packages/symmetry/src/frames.ts
packages/symmetry/src/group.ts
packages/symmetry/src/guide.ts
packages/symmetry/src/handleDrag.ts
packages/symmetry/src/index.ts
packages/symmetry/src/kinds.ts
packages/symmetry/src/pbt.fixture.ts
packages/symmetry/src/settings.ts
packages/symmetry/src/wallpaper.ts

<!-- done: 18 findings, files read: 11 -->
