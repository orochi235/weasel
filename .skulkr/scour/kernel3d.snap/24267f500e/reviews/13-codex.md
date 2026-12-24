## A visible box can refuse every level drag when its screen center is above the horizon

- where: packages/kernel3d/src/screenPose.ts:69 (draggedOnLevel)
- scenario: Use a level camera at (0, 1, 10) looking toward (0, 1, 0) and a ground-level pose at the origin for an upright mesh whose local bounds extend from y=0 to y=4. The visible box's screen center is above the horizon. The ray through that center cannot hit the pose's level plane in front of the camera, so the function returns the unchanged pose even for a horizontal drag with a perfectly visible ground anchor at the projected pose origin.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: function
- cause: screen-box midpoint used as the only level-plane drag anchor
- confidence: sure

## Fractional-height panes project with the wrong aspect ratio

- where: packages/kernel3d/src/project.ts:52 (viewProjectionOf)
- scenario: Pass an animated pane with a measured size of 100 by 0.5 CSS pixels. Projection and ray casting use aspect 100 while the screen mapping uses the actual aspect 200. A point's horizontal displacement is doubled relative to a camera drawn with that pane's aspect, so overlays and pointer rays disagree with that rendering.
- evidence: read
- severity: low
- fix:
- size: line
- cause: height clamped to one for a positive-area pane
- confidence: sure

## A zero-width rectangle produces a box shorter than the available view-plane height

- where: packages/kernel3d/src/screenPose.ts:163 (extentsCovering)
- scenario: Convert a centered vertical screen line with width 0 and nonzero height at yaw 0 and pitch 30 degrees. The depth axis is z, and a y-only world box can match the full view-plane height using extent height / cos(30 degrees). The fallback evaluates 0 / 0 for the horizontal constraint and defaults the entire fit factor to 1. Its view-plane height is only about 87 percent of the requested height.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a satisfied zero-span constraint poisons the fit ratio
- confidence: sure

## Replacing a world's scene can leave snapping indexed against the old document

- where: packages/kernel3d/src/snap/boxIndex.ts:51 (current)
- scenario: Query twice on a World3d with one committed cube to build its index, then assign world.scene to a separately created scene with the same version and one cube in a different location. With the same bounds callback, subsequent queries still read the old cube's indexed box and miss the replacement cube. The exclusion cache already distinguishes scene identities, so the same query can combine exclusions from the new scene with boxes from the old one.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cache key omits scene identity
- confidence: sure

## Unlimited reach admits targets behind the camera

- where: packages/kernel3d/src/snap/reach3d.ts:97 (reachedFrom)
- scenario: With the default camera at z=10, a visible probe at the origin, and a gesture free to move in the x-z plane, ask inReach about (0, 0, 11) using Infinity reach. The unbounded x-z box and empty side list return true, even though that point has negative clip w and cannot draw or be a valid snap landing. Sources can offer invisible targets arbitrarily far behind the camera when they use this reach.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unlimited pixel reach removes the camera-facing condition
- confidence: sure

## Exact snap coordinates can move a node off its tilted level plane

- where: packages/kernel3d/src/snap/landing.ts:68 (landingOf)
- scenario: In a world with up proportional to (1, 1, 0), move a point probe from the origin on the level plane x + y = 0 and snap it to a box center at (0.5, -0.4999995, 0). The target is within the resolver's 1e-6 world-space tolerance. The resolver returns a delta on the input plane, but landingOf copies both target coordinates over that delta because neither axis is individually fixed. Translate consumes the resulting landing directly, raising the node off its level plane and leaving the world landing different from the screen outcome.
- evidence: read
- severity: low
- fix:
- size: design
- cause: independent coordinate corrections ignore the coupled input constraint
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

<!-- done: 6 findings, files read: 11 -->
