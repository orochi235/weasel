## An ineligible foreground node blocks point picking behind it
- where: packages/kernel3d/src/deps.ts:92 (createPickNearest)
- scenario: Give SceneCanvas this picker and put a fully faded node in front of a visible node on a painted layer. The ray selects the faded node, then core's usePointPick removes that one id and returns no hit. The visible node should be picked. Entered-group pointer filtering can mask an eligible node behind an out-of-scope node the same way.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/pickIndex.ts, packages/core/src/core/adapters/types.ts, packages/core/src/canvas/SceneCanvas/usePointPick.ts
- size: design
- cause: nearest hit chosen before node eligibility filters
- confidence: sure

## Pose editing can reuse an old camera during an unrelated preview
- where: packages/kernel3d/src/deps.ts:49 (createCastableViewportReader)
- scenario: Translate a node with a valid camera, then collapse the pane. While another node has a preview override, call translate for a fresh nudge in the collapsed pane. The override count preserves the cached viewport and the nudge moves the node through the old camera. With no castable camera for the nudge, the pose should stay put.
- evidence: read
- severity: low
- fix:
- size: design
- cause: scene-wide preview count used as gesture identity
- confidence: sure

## Aim coordinates put 2D points off tilted ground
- where: packages/kernel3d/src/ground.ts:43 (fromAimPoint)
- scenario: Set up to (0, 1, 0.5). In aimSpace3d, projecting the 2D aim point (0, 2) uses world (0, 0, 2), above the plane y + 0.5z = 0. Unprojecting that screen point casts onto the actual ground and generally yields a different 2D point. Ground coordinates should map onto that plane and round-trip.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/aim.ts
- size: design
- cause: ground basis drops the tilt in up
- confidence: sure

## Camera dep callbacks lose their options receiver
- where: packages/kernel3d/src/createCameraDep.ts:34 (createCameraDep)
- scenario: Pass a camera controller instance implementing CameraDepOptions with a set method that writes its private camera field. Orbit calls dep.set(camera), which executes that method with the dep object as this and throws a private-field error. The call should update the controller. Origin, limits and home also get copied onto the dep and lose their original receiver.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: methods copied without preserving receiver
- confidence: sure

## A non-pickable foreground mark still wins the 3D ray test
- where: packages/kernel3d/src/deps.ts:81 (pickOnRay)
- scenario: Put a decorative mark with pickable: false in front of a regular mark and press through both. The ray returns the decorative mark because nearestOnRay checks the bounds, layer and exclusion list but never checks pickable. Core's geometry override path accepts that answer, whereas standard scene picking passes through non-pickable marks.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/pickIndex.ts
- size: function
- cause: scene pickability flag dropped by the ray picker
- confidence: sure

## Insert footprints put their centers off tilted ground
- where: packages/kernel3d/src/insert.ts:167 (createInsert3dDep)
- scenario: Set up to (0, 1, 0.5) and start a centered drag at a ray hit of (0, -1, 2). The dep gives the factory a center of (0, 0, 2) because it copies the two dominant ground coordinates into a zeroed vector. The factory should receive the snapped or cast center on the ground plane. The ordinary drag path drops the midpoint's y the same way.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: footprint center discards one component of the ground hit
- confidence: sure

## A narrow custom arrowhead leaves shaft corners protruding
- where: packages/kernel3d/src/lines/head.ts:54 (headFor)
- scenario: Draw a straight arrow with shaftHalf 8, lenRatio 1, aspect 0.25 and enough length to avoid the cap. The head base and the shaft both have half-width 2. The shaft extends 10 percent into the triangle, where the triangle's half-width is 1.8, so both shaft corners stick out. The shaft should stay inside the triangle through the overlap.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/lines/pass.glsl.ts
- size: line
- cause: shaft width clamped at the head base instead of the overlap endpoint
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
