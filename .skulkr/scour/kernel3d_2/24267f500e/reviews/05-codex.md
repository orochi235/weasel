## Tilted-up insertion places the footprint center off the ground
- where: packages/kernel3d/src/insert.ts:167 (createInsert3dDep)
- scenario: Use up = (0, 1, 1) and click where the ray hits (2, -3, 3). The footprint center becomes (2, 0, 3), which is off the plane y + z = 0 and displaced from the clicked point. The center should remain on the plane at the ray hit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: discarding the dominant coordinate of the ground hit
- confidence: sure

## Aim conversion uses a different ground plane from ray casting when up tilts
- where: packages/kernel3d/src/ground.ts:37 (toAimPoint)
- scenario: With up = (0, 1, 1), a ray can hit (2, -3, 3) on the ground. The conversion reports height -3. The inverse maps the corresponding flat aim point to (2, 0, 3), so aimSpace3d's ground unprojection and projection fail to bring back the original pixel. Height zero and flat aim points should use the same plane as groundHit.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/aim.ts
- size: function
- cause: dominant-axis height substituted for height above the tilted plane
- confidence: sure

## Ray picking stops one world unit from the near plane
- where: packages/kernel3d/src/deps.ts:81 (pickOnRay)
- scenario: With the default camera at distance 10 looking at a unit cube centered on its target, a center click returns null through both createPickNearest and createNodeAtPoint3dDep. rayThroughScreenPoint normalizes the direction, so the hard-coded t limit of 1 rejects the cube even though it is well inside the camera's far plane.
- evidence: read
- severity: high
- fix:
- size: function
- cause: normalized ray mistaken for a near-to-far segment
- confidence: sure

## Hidden and locked solids can be picked or marquee-selected
- where: packages/kernel3d/src/deps.ts:81 (pickOnRay), packages/kernel3d/src/deps.ts:126 (createAreaSelect3dDep)
- scenario: Put a cube on a painted layer within one unit of the near plane and hide it via its node flag or its parent's flag. The ray can still return the hidden cube, and a marquee still selects it. A locked cube is also included in the marquee, unlike the core marquee. The ray must reject an ineligible candidate before choosing its nearest hit so a hidden solid cannot swallow a hit on one behind it.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/pickIndex.ts
- size: design
- cause: index queries receive a layer gate but skip scene node gates
- confidence: sure

## A preview in another interaction can keep a stale drag camera alive
- where: packages/kernel3d/src/deps.ts:49 (createCastableViewportReader)
- scenario: Move a node through a valid camera, end the drag, and keep an independent pose override active on another node. If the pane then collapses and a keyboard nudge invokes translate, the reader still returns the previous viewport, so the nudge moves through an old camera. Only an ongoing gesture that established that camera should reuse it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: scene-wide override presence used as gesture identity
- confidence: sure

## Camera options methods receive the dep as their receiver
- where: packages/kernel3d/src/createCameraDep.ts:34 (createCameraDep)
- scenario: Pass a camera controller object whose set method updates this.camera and whose home method reads this.initialCamera. A camera action calls the dep method with the dep as this. The controller's camera stays unchanged, and home can give the action undefined. The callbacks should execute on the options object that owns their state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: copying stateful methods onto another object
- confidence: sure

## The insert node factory loses its receiver
- where: packages/kernel3d/src/insert.ts:117 (nodeMinter)
- scenario: Pass an options object with a node(footprint) method that reads this.world.scene to choose the layer. Both commit and build pass through a detached call to node, so the first insertion throws reading world from undefined.
- evidence: read
- severity: low
- fix:
- size: line
- cause: detached invocation of an options method
- confidence: sure

## Files read

packages/kernel3d/src/composePose3.ts
packages/kernel3d/src/createCameraDep.ts
packages/kernel3d/src/deps.ts
packages/kernel3d/src/ground.ts
packages/kernel3d/src/icons.gen.ts
packages/kernel3d/src/icons.table.ts
packages/kernel3d/src/index.ts
packages/kernel3d/src/insert.ts
packages/kernel3d/src/kitSettings.ts
packages/kernel3d/src/lines/head.ts

<!-- done: 7 findings, files read: 10 -->
