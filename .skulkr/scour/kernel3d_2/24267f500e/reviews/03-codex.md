## A tilted world's insert footprint leaves the ground plane
- where: packages/kernel3d/src/insert.ts:167 (createInsert3dDep)
- scenario: With world up set to (0.6, 0.8, 0), start a from-center drag where the camera ray hits (4, -3, 0). The factory receives (4, 0, 0) as the center, even though the drag has explicitly named a center and the returned point is off the ground. A node placed at the footprint center floats above the plane.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/ground.ts
- size: function
- cause: ground center drops the dominant-axis coordinate
- confidence: sure

## Aim coordinates put 2D points off the ground in a tilted world
- where: packages/kernel3d/src/ground.ts:43 (fromAimPoint)
- scenario: With up (0.6, 0.8, 0), unproject the screen point of (4, -3, 0) with aimSpace3d, then project the resulting aim point in the same view. Unproject reports (4, 0, 0) in aim coordinates after setting height to zero, and project reconstructs world (4, 0, 0). The point leaves the ground and generally returns a different pixel.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/aim.ts
- size: design
- cause: aim height is measured on the dominant axis instead of normal to the ground
- confidence: sure

## Hidden solids intercept 3D picks and appear in marquee hits
- where: packages/kernel3d/src/deps.ts:81 (pickOnRay), packages/kernel3d/src/deps.ts:126 (createAreaSelect3dDep)
- scenario: Put a hidden cube immediately in front of a visible one on the same visible layer. The ray query can return the hidden cube, since the index tests its AABB and the dep passes only an optional layer gate. The direct node-at-point dep returns the hidden ID, and createPickNearest can lose the visible hit even if the canvas later filters the returned ID. A marquee covering both also returns the hidden ID from hitTestArea.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/pickIndex.ts
- size: function
- cause: scene node visibility is missing from 3D candidate filtering
- confidence: sure

## An insert beneath a parent on a higher layer fails when the factory omits the layer
- where: packages/kernel3d/src/insert.ts:120 (nodeMinter)
- scenario: Return a valid parent ID on the second layer from a node factory and omit its optional layer. The dep assigns the first layer, and core rejects the insert because a child cannot render below its parent. The parent's own layer is a valid default for the requested insertion.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: layer default ignores the requested parent
- confidence: sure

## Camera dep forwards methods with the wrong receiver
- where: packages/kernel3d/src/createCameraDep.ts:34 (createCameraDep)
- scenario: Pass a camera controller as options, with set(camera) updating this.camera and the viewport reading controller.camera. An orbit invokes dep.set and writes camera on the dependency object, so the viewport never sees the change. Forwarded origin, limits and home methods likewise read the dependency object when they access this.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: options methods are copied without their receiver
- confidence: sure

## Narrow arrowheads let the shaft protrude through the sides
- where: packages/kernel3d/src/lines/head.ts:54 (headFor)
- scenario: On a straight constant-depth line use shaft half-width 8 and head shape { lenRatio: 1, maxShare: 0.5, aspect: 0.25 }. The uncapped head has half-width 2 at the base and 1.8 where the shaft ends after 10% overdraw. The shaft keeps half-width 2, leaving a squared protrusion on each side where it should be covered by the triangle.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/lines/pass.glsl.ts
- size: line
- cause: shaft width is clamped at the head base instead of at the overlap endpoint
- confidence: sure

## An unrelated preview can make a fresh move use an old camera
- where: packages/kernel3d/src/deps.ts:49 (createCastableViewportReader)
- scenario: Move node A while the pane is valid, finish the move, and resize the pane to zero width. Keep a preview for node B active, then nudge A through the same descriptor. The descriptor sees B's override and returns the cached viewport from A's previous move, so A moves through an obsolete camera even though a fresh nudge with an uncastable viewport should leave it in place.
- evidence: read
- severity: low
- fix:
- size: design
- cause: camera fallback uses any scene override as evidence of the current gesture
- confidence: sure

## A node factory loses its options receiver during insert
- where: packages/kernel3d/src/insert.ts:151 (createInsert3dDep)
- scenario: Define the factory with the documented node(footprint, extras) method syntax and have it consult this.world.scene to choose the data it creates. Both build and commit invoke the extracted factory as a bare function, so the factory throws on this.world.
- evidence: read
- severity: low
- fix:
- size: line
- cause: node factory is passed unbound to nodeMinter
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

<!-- done: 8 findings, files read: 10 -->
