## World-radius culling drops targets within the screen snap reach
- where: packages/kernel3d/src/snap/session3d.ts:206 (worldPerPx)
- scenario: With a camera looking almost horizontally over the ground, move the pointer's ground hit one world unit farther along the view direction from a ground-level box corner. The separation can project to just a few pixels while the world radius for those pixels is much less than one unit. boxSnapSource rejects the corner before resolveSnap can apply its screen-distance check. Candidates inside the configured pixel reach should survive collection.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/sources.ts
- size: design
- cause: constant-depth pixel scale used for depth-changing offsets
- confidence: sure

## A missed cast returns stale snap marks after clearing the store
- where: packages/kernel3d/src/snap/session3d.ts:64 (createSession3d)
- scenario: Snap an axis move, then move the pointer beyond the casting plane's horizon or orbit until the axis faces the camera, with snap suspension held. The failed cast clears the mark store but returns the preceding frame's held flag and marks. The last valid landing should remain usable while snap metadata reflects the cleared store and suspension.
- evidence: read
- severity: low
- fix:
- size: line
- cause: whole outcome reused as landing fallback
- confidence: sure

## A finite grid pitch can generate a non-finite line
- where: packages/kernel3d/src/snap/sources.ts:176 (groundGridSource)
- scenario: Set the documented finite positive pitch to 1e308 and collect at a ground probe with x=1e308 and z=0. The grid index is 1 and passes the safe-integer check, but the neighboring coordinate overflows to Infinity, and multiplying the axis's zero components by Infinity introduces NaNs in the emitted locus. The source should emit only representable grid lines.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked grid-coordinate arithmetic
- confidence: sure

## Constrained snapping searches around the raw pointer instead of the constrained landing
- where: packages/kernel3d/src/snap/session3d.ts:182 (candidatesOf)
- scenario: With a nearly top-down view, drag on the ground with the axis constraint held. Put the unconstrained hit at world x=10, z=2, which constrains to x=10, z=0, and place a ground-level box corner at x=10.05, z=0. At 100 px per world unit with an 8 px reach the corner is within reach of the constrained position, but boxSnapSource searches around z=2 and drops it. The resolver measures reach from the constrained position, so candidate collection needs to cover that position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collection and resolution use different reach origins
- confidence: sure

## A depth-axis drag freezes even when the axis is visible off center
- where: packages/kernel3d/src/snap/session3d.ts:172 (facingAlong)
- scenario: Use a level camera looking along -z and drag a node several units to the right of center along z. The node's projected x changes with depth, so its axis has a visible screen direction. facingAlong uses the camera's center forward vector, finds it parallel to the axis, and returns null for every pointer sample. The cast plane should account for the eye's direction from the subject, so this visible axis remains draggable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: view-center direction used for an off-center perspective ray
- confidence: sure

## A zero world-up vector leaves the camera usable but disables snap casts
- where: packages/kernel3d/src/snap/session3d.ts:57 (createSession3d)
- scenario: Configure world.up as {x:0,y:0,z:0}. The camera explicitly falls back to +y for a vector without direction, and the world still renders. The snap session normalizes the same vector to zero and uses it as the point or level-move cast-plane normal, so castOntoPlane always rejects the ray. Snap casts and grid source should use the same effective up as the camera.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/world.ts, packages/kernel3d/src/snap/sources.ts
- size: function
- cause: inconsistent fallback for invalid up
- confidence: sure

## Dolly subtracts the pane origin from an already view-local anchor
- where: packages/kernel3d/src/tools.ts:176 (cameraDollyAction)
- scenario: Put a CanvasView at canvas x=300 and configure its camera dep origin to {x:300,y:0}. Wheel or use a Safari pinch at view-local x=100. Both dispatcher channels pass x=100 through clientX, then the action subtracts 300 and anchors at x=-200. The world point under the pointer drifts during the dolly instead of staying fixed.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/cameraDep.ts, packages/kernel3d/src/createCameraDep.ts
- size: function
- cause: duplicate canvas-to-view conversion
- confidence: sure

## Descendant traversal can throw on a wide group
- where: packages/kernel3d/src/world.ts:107 (withDescendants)
- scenario: Pick or snap while excluding an imported group with roughly 150,000 immediate children. The traversal passes the full child list as arguments to Array.push and exceeds the argument limit in common JavaScript engines. A wide group should traverse like the same nodes arranged in smaller groups.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded argument spread
- confidence: sure

## Files read

packages/kernel3d/src/snap/session3d.ts
packages/kernel3d/src/snap/sources.ts
packages/kernel3d/src/testScene.ts
packages/kernel3d/src/toolSets.ts
packages/kernel3d/src/tools.ts
packages/kernel3d/src/world.ts

<!-- done: 8 findings, files read: 6 -->
