## An area-preserving screen resize drops the scale constraint
- where: packages/kernel3d/src/screenPose.ts:256 (remappedPose)
- scenario: Remap the bounds of a perspective cube off the optical axis with a screen map that doubles width and halves height, moving its screen center sideways. The geometric mean factor is 1, so the code freezes the world scale and solves only for the new center. Moving off axis changes the apparent width of the cube because its front and back move by different amounts on screen. The resulting geometric mean screen size changes even though the requested factor is 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: world scale frozen at a screen size ratio of one
- confidence: sure

## A valid near-plane iterate is discarded when a slope sample crosses the plane
- where: packages/kernel3d/src/rootNear.ts:30 (rootNear)
- scenario: During a perspective resize, a box can start with its nearest face on or just inside the near plane. Its screen center or size still needs correcting, and a smaller box is a valid solution. If the positive log-scale sample enlarges the box across the plane, poseDrawing returns null for that sample and rootNear immediately abandons the solve. The resize falls back to the flat approximation even though sampling toward a smaller box gives a usable slope. The same exit can discard an iterate already within the caller's tolerance if the residual is above the tighter loop threshold.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: forward-only slope sampling at a domain boundary
- confidence: sure

## An axis-constrained level drag can jump across the near plane and freeze
- where: packages/kernel3d/src/screenPose.ts:126 (inReach)
- scenario: With a level camera at (0, 1, -10) looking along +z, near 1, and a unit cube centered at (-14, 0, 0), drag on y=0 to the screen point for (0, 0, -8.8) while holding the axis constraint. Both endpoints fit in a 2:1 view with a 90-degree vertical FOV. The first corner probe has already crossed the near plane at the raw delta, so the resolver falls back to world distance and projects (14, 0, -8.8) onto the diagonal at (11.4, 0, -11.4). The reach check accepts it, then the session cannot project the landing and returns the previous frame or the press pose. The diagonal crosses the near boundary at a valid landing the drag could stop at.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: constrained reach checks depth in only one direction
- confidence: sure

## A hidden override on a nested group leaves its children in the move probes
- where: packages/kernel3d/src/snap/probes3d.ts:34 (subjectOf)
- scenario: Move an outer group with one visible cube and a distant cube under an inner group whose transient override sets hidden to true. The drawn walk in lod.ts prunes the inner group. subjectOf supplies each child's shown node to drawsItself, but the gate climbs through the stored scene and sees the inner group as visible. The distant cube expands the move probe box even though it has disappeared from the view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visibility gate resolves ancestors through stored nodes
- confidence: sure

## A visible group cannot start a snap move when its origin is clipped
- where: packages/kernel3d/src/snap/probes3d.ts:30 (subjectOf)
- scenario: Select a group with no bounds of its own and a child translated in front of the camera, while the group's origin is behind the near plane. The child's box draws and contributes to subject.box, but the move session calls levelAnchor with subject.anchor.box, which is just the clipped group origin. The session cannot cast a drag from the visible selection and keeps returning its press landing. The descendants' drawn bounds could supply the cast anchor while retaining the group's position as the lead landing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cast anchor uses an empty group's origin instead of its drawn geometry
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
