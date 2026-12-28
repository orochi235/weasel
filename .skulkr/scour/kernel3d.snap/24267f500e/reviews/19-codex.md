## Level reach accepts a constrained move through the near plane
- where: packages/kernel3d/src/screenPose.ts:126 (inReach)
- scenario: Move a cube along the ground with the axis modifier held, using an oblique camera a few units from the cube. Drag toward the eye along that axis, far enough that projecting the pointer's valid ground cast onto the axis puts the constrained result closer than the near plane. The raw ground cast stops at the clip boundary, but the constrained result passes inReach because it tests only the maximum depth. The session then fails to project the landing and falls back to the unsnapped path, losing the axis constraint. The constrained drag should stop where the axis crosses the near plane.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: reach check omits minimum visible depth
- confidence: likely

## A valid screen pose can be discarded when the next slope sample clips
- where: packages/kernel3d/src/rootNear.ts:30 (rootNear)
- scenario: Resize a box until its near face is within one finite-difference size step of the near plane. If an iterate draws within the requested pixel tolerance but outside the tighter tolerance times 0.001, rootNear takes another slope sample. The positive log-scale step crosses the near plane, poseDrawing returns null for the sample, and rootNear discards the already acceptable iterate. remappedPose then uses the flat fallback even though the search already found a pose that met the tolerance.
- evidence: read
- severity: medium
- size: line
- cause: invalid slope sample bypasses final tolerance check
- confidence: sure

## A presentation-hidden group still contributes its children to move snap probes
- where: packages/kernel3d/src/snap/probes3d.ts:34 (subjectOf)
- scenario: Select a group containing a visible cube and a nested group with a distant cube. Set the nested group's documented presentation override to { hidden: true } and start a move of the selection. The draw walk skips the nested subtree. subjectOf applies shown overrides to every node it measures, but the gate it passes those nodes to walks ancestors through the stored scene. The hidden subtree's distant cube still expands the probe box, so snapping can land on an edge the selection no longer displays.
- evidence: read
- severity: medium
- size: line
- cause: ancestor visibility gates read stored flags
- confidence: sure

## A horizontal screen line can collapse to a point even when a box can fill it
- where: packages/kernel3d/src/screenPose.ts:296 (extentsCovering)
- scenario: With +y up and both yaw and pitch set to 30°, pass poseFromBounds a nonzero-width, zero-height rectangle whose screen y is the vanishing point of the world x-axis. A box with only an x extent can fill the line at the template depth. The flat estimate sets all extents to zero because x has a nonzero camera-up component, and poseFromBounds then gives rootNear no size variables. It returns a point for the whole line.
- evidence: read
- severity: low
- size: function
- cause: flat seed excludes extents that perspective can project onto a line
- confidence: sure

## A probe just past the far plane cannot snap back into view
- where: packages/kernel3d/src/snap/reach3d.ts:85 (coneAt)
- scenario: With a level camera at z=10 looking down −z and far=20, move a box whose center is in view but whose back corner is at (0, 0, −10.1). A point source checking q.inReach for that corner and target (0, 0, −9.9) gets false. The target is inside the clip planes, on the gesture's level plane, and projects to the same screen pixel under the resolver's projectThrough. Projectability of the probe and visibility of its proposed landing are separate conditions. The source should receive a reach containing the visible target.
- evidence: read
- severity: medium
- size: function
- cause: far-plane check on cone origin instead of landing alone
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
