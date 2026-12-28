## A failed slope sample discards a valid screen-rectangle solution
- where: packages/kernel3d/src/rootNear.ts:30 (rootNear)
- scenario: With a level camera and near distance 1, resize a centered box at depth 1.5 with depth extent 0.5 by a screen factor of 1.999999. The starting scale puts its front at depth 1.00000025. The positive log-scale sample puts that face behind the near plane, so the solver returns null and the remap uses the starting scale. A smaller world scale of about 1.714285 draws the requested size with clearance from the near plane.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one-sided slope sampling aborts before checking the accepted tolerance
- confidence: sure

## A partially visible box can refuse a screen remap
- where: packages/kernel3d/src/screenPose.ts:241 (remappedPose)
- scenario: Use a level camera with near distance 1 and an axis-aligned box centered 0.75 units in front of the eye with depth 1. The far face is visible and the near-clipped screen box has area. Move that screen rectangle sideways. Both casts use the center plane at depth 0.75, behind every ray's origin, so the function returns the original pose. A sideways move at this depth is possible and keeps the same portion of the box clipped.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clipped boxes use a center plane their screen rays cannot reach
- confidence: sure

## A hidden override on a group leaves its children in the moving subject's snap box
- where: packages/kernel3d/src/snap/probes3d.ts:34 (subjectOf)
- scenario: Begin a move of an outer group containing a visible cube and an inner group whose hidden override conceals another cube well to the right. The individual node reads already use nodeAsShown, as the earlier ruling says. The draw gate still walks ancestors through the stored scene, so the inner cube contributes to the subject's corners and center even though the render walk hides it. The move can snap by an invisible corner instead of the visible cube's corner.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ancestor visibility uses stored flags while leaf visibility uses shown flags
- confidence: sure

## A hidden preview can continue to attract snaps
- where: packages/kernel3d/src/snap/boxIndex.ts:37 (boxesOf)
- scenario: With optional LOD absent, hide a target cube through a scene override and drag a different cube past it. The renderer drops the target, while the snap scan still admits its stored visible flag. A built index also retains it because the hidden override does not bump the scene version. The source can hold to a cube the user cannot see.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target visibility and cache invalidation omit shown hidden flags
- confidence: sure

## A visible off-center mesh can have no level drag anchor
- where: packages/kernel3d/src/screenPose.ts:78 (levelAnchor)
- scenario: For a level camera at y=0 with near distance 1, take a node whose pose is at y=1 and depth 0.75 and whose world box spans y=-1 to 1 and depths 0.25 to 1.25. The level-projected center and the pose origin both lie behind the near plane. The clipped outline has a center on the horizon, so the last ray is parallel to the node's level plane. Dragging does nothing even though rays through the visible top of the box meet that plane and could anchor the drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: all three anchor samples can miss a level plane that visible parts of the box reach
- confidence: sure

## Screen resizing skips the solver for a box unbounded across the view
- where: packages/kernel3d/src/screenPose.ts:204 (nearestDepth)
- scenario: Look straight down -z at a box centered at depth 5, unbounded along x, with height and depth both 1. Use a zero-width source rectangle to ask for twice the projected height, as the height-only remap contract permits. The x term of the near-plane test is zero times infinity, so every trial is rejected. The fallback doubles the world scale and makes the screen height 2.25 times the original because the nearer face also advances. A finite scale can give exactly twice the height.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the near-plane support test multiplies a zero coefficient by infinite ends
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

<!-- done: 6 findings, files read: 12 -->
