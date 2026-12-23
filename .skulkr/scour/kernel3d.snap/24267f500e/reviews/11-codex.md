## A quarter-turned flat primitive cannot reliably grow its collapsed dimension
- where: packages/kernel3d/src/pose3.ts:113 (withAabb)
- scenario: Give a unit cube scale (0, 1, 1) and a 90° rotation about Z using the usual sine and cosine quaternion, then request a one-unit world Y extent. The old Y extent is a tiny nonzero contribution from local Y because the rotation matrix rounds. The function computes a large Y ratio and zero growth, leaves local X at zero, and barely changes local Y because that axis's weight along world Y is squared. The resulting box stays flat instead of attaining the requested extent under the documented right-angle resize.
- evidence: read
- severity: medium
- size: function
- cause: exact zero test on a rotated extent
- confidence: sure

## Uniform screen resize overshoots even for a centered cube
- where: packages/kernel3d/src/screenPose.ts:124 (remappedPose)
- scenario: Look straight at a centered 2-unit cube from 5 units away and ask to double its centered screen bounds. The code doubles all three extents at the same center depth. The front face moves from depth 4 to depth 3, so its projected width and height grow by 8/3 rather than 2. Both requested screen ratios agree in this case and a uniform resize at fixed center depth can satisfy them.
- evidence: read
- severity: medium
- size: function
- cause: scale computed without the change in projected depth
- confidence: sure

## Building a pose from screen bounds makes the projected outline too large
- where: packages/kernel3d/src/screenPose.ts:222 (poseFromBounds)
- scenario: Use an 800×600 pane with a 90° vertical field of view, a camera looking straight along −Z, and a template 5 units from the eye. A centered 300×300 rectangle maps to a 5×5 cross-section on the template plane. The method returns a 5×5×5 cube, whose front is only 2.5 units from the eye and projects to 600×600. A smaller cube at the same center depth can give the requested outline while preserving the geometric-mean extent rule.
- evidence: read
- severity: medium
- size: function
- cause: solving extents in the view plane instead of in perspective
- confidence: sure

## A visible object can freeze when its screen-box center hits its level before the near plane
- where: packages/kernel3d/src/screenPose.ts:69 (draggedOnLevel)
- scenario: With a level camera at (0, 0, 5) looking along −Z and near distance 1, give a pose at (0, 0.25, 3) a custom world box spanning Y=1 to 2 and Z=2 to 4. The visible screen box's center ray has an upward slope of about 1.17, so it reaches the pose's Y=0.25 level before the near plane. The starting cast fails and even a small horizontal drag returns the original pose. The pose itself is in front of the camera at a valid depth and its projected position supplies a usable anchor.
- evidence: read
- severity: medium
- size: function
- cause: only the projected bounds center can anchor a level drag
- confidence: sure

## The snap index keeps the previous document's boxes after a scene swap
- where: packages/kernel3d/src/snap/boxIndex.ts:50 (current)
- scenario: Query a world twice to build its index, then replace `world.scene` with a separately initialized scene at the same version and keep the bounds callback. This is the scene replacement pattern exercised by the pick-index tests. The next snap query returns boxes from the first scene, so deleted targets can keep attracting snaps and new targets are omitted.
- evidence: read
- severity: medium
- size: line
- cause: scene identity omitted from cache key
- confidence: sure

## Reusing an exclusion array hides the previous gesture's targets
- where: packages/kernel3d/src/snap/boxIndex.ts:59 (excludedOf)
- scenario: Keep a mutable string array for the active gesture exclusions and use it first to exclude A, then replace its entry with B before another gesture in the same scene. Both uses satisfy the readonly-array parameter. The cached descendant set still excludes A and offers B, so the second gesture can snap to the object it is moving.
- evidence: read
- severity: medium
- size: function
- cause: exclusion cache keys on array identity alone
- confidence: sure

## A translation-only remap moves the screen outline farther than requested
- where: packages/kernel3d/src/screenPose.ts:115 (remappedPose)
- scenario: Put a centered 2-unit cube 5 units from a straight-on camera and translate its screen rectangle 30 px to the right without resizing it. The method converts the 30 px at the cube center's depth of 5. For a pan small enough that both projected horizontal extrema stay on the front face, they move 37.5 px because the front face is at depth 4. The screen-box center therefore overshoots the rectangle's new center.
- evidence: read
- severity: medium
- size: function
- cause: translation unprojected at center depth despite the front face defining the screen anchor
- confidence: sure

## A positive fractional pane height changes the horizontal projection scale
- where: packages/kernel3d/src/project.ts:51 (viewProjectionOf)
- scenario: A host supplies a 100×0.5 CSS-pixel viewport during a layout transition and renders with `cameraFrame(camera, width / height)`. Projection and picking use aspect 100 while rendering uses 200. A world point offset from the view axis projects twice as far horizontally in the kernel as it does in the host, and a pointer position through the visible point casts a different ray.
- evidence: read
- severity: low
- size: line
- cause: aspect denominator clamps positive fractional sizes to one
- confidence: sure

## Files read

packages/kernel3d/src/pose3.ts
packages/kernel3d/src/project.ts
packages/kernel3d/src/screen.ts
packages/kernel3d/src/screenPose.ts
packages/kernel3d/src/snap/boxIndex.ts
packages/kernel3d/src/snap/landing.ts
packages/kernel3d/src/snap/marks.ts
packages/kernel3d/src/snap/plane.ts
packages/kernel3d/src/snap/probes3d.ts
packages/kernel3d/src/snap/reach.fixture.ts
packages/kernel3d/src/snap/reach3d.ts

<!-- done: 8 findings, files read: 11 -->
