## The solver discards a usable iterate when a slope sample crosses the near plane
- where: packages/kernel3d/src/rootNear.ts:30 (rootNear)
- scenario: With a head-on camera two units from a centered unit cube, near and far distances of 1 and 5, and a centered 2× screen resize, remappedPose starts the solve at world scale 2. The front face is at the near plane and a positive log-scale sample crosses it. The solver aborts and returns the flat estimate, which draws 3× the original width and height. World scale 1.6 draws the requested 2× and can be reached by reading the scale slope from the shrinking side.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/rootNear.ts
- size: function
- cause: invalid forward sample aborts the solve
- confidence: sure

## Translating a half-infinite box can move its screen center only half as far as requested
- where: packages/kernel3d/src/screenPose.ts:204 (nearestDepth)
- scenario: With an 800-pixel-wide head-on viewport, a horizontal ray-shaped world box starting at the optical axis and extending to positive infinity at fixed depth draws from x=400 to x=800. Remap that outline 40 pixels right. The x coefficient of the near plane is zero and nearestDepth multiplies it by the infinite end, producing NaN. This disables the exact center solve and the fallback projects the finite end at x=440, moving the center by 20 pixels. The finite end could instead move to x=480 to move the center by all 40 pixels.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/screenPose.ts
- size: line
- cause: zero depth coefficient multiplied by infinity
- confidence: sure

## A probe just beyond the far plane cannot snap back to a visible target
- where: packages/kernel3d/src/snap/reach3d.ts:85 (coneAt)
- scenario: Use a level camera at (0, 2, 10) looking toward negative z with far=10. Move a unit cube to an unsnapped center at (0, 1, 0.49). Its back bottom right probe at (0.5, 0.5, -0.01) is clipped, but a point box at (0.5, 0.5, 0.01) is visible and less than a pixel from the probe's projected position in a 600-pixel-tall viewport with a π/4 field of view. Snapping that probe moves the cube toward the camera and keeps the anchor within reach. boxSnapSource never offers the target for that probe because coneAt returns null before checking the target depth. The session's screen metric can measure both positions.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/reach3d.ts
- size: line
- cause: target depth clipping also rejects the cone origin
- confidence: sure

## A hidden override on a group leaves its descendants in the move probes
- where: packages/kernel3d/src/snap/probes3d.ts:34 (subjectOf)
- scenario: Select a visible mark at x=0 and a group whose child sits at x=20. Apply a hidden:true override to the group while retaining the selection, then begin a move. The renderer hides the group's subtree, but subjectOf tests the child against the stored ancestor and includes its box, extending the move's snap probes and axis-handle placement to invisible geometry. Passing nodeAsShown for the child does not apply the override to ancestor lookups.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/probes3d.ts
- size: function
- cause: shown nodes tested against stored ancestor flags
- confidence: sure

## A mark hidden by a live override still offers its stored box as a snap target
- where: packages/kernel3d/src/snap/boxIndex.ts:37 (boxesOf)
- scenario: In a world without LOD state, hide a target mark with scene.overrides.set(id, { hidden: true }) and drag a different mark near its stored position. drawnNodes3d leaves it out, but both the scan and the cached index offer its box to boxSnapSource and alignPlaneSource, so the move can hold to a mark the user cannot see. A visibility filter needs to see the current override even when the index retains document coordinates.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/boxIndex.ts
- size: function
- cause: snap target visibility uses stored flags
- confidence: sure

## Files read

packages/kernel3d/src/pose3.ts
packages/kernel3d/src/project.ts
packages/kernel3d/src/rootNear.ts
packages/kernel3d/src/screen.ts
packages/kernel3d/src/screenPose.ts
packages/kernel3d/src/snap/boxIndex.ts
packages/kernel3d/src/snap/landing.ts
packages/kernel3d/src/snap/marks.ts
packages/kernel3d/src/snap/plane.ts
packages/kernel3d/src/snap/probes3d.ts
packages/kernel3d/src/snap/reach.fixture.ts
packages/kernel3d/src/snap/reach3d.ts

<!-- done: 5 findings, files read: 12 -->
