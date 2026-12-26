## The rotated green box can be selected by clicking empty space
- where: apps/guide-stoat/src/steps/45-3d/Room.tsx:75 (RoomApp)
- scenario: Orbit to look down on Green and click just inside a corner of its world-aligned bounding rectangle, outside the rotated top face. The renderer projects the rotated cube, but createPickNearest accepts ray hits on its enclosing world AABB. A click on the visible floor beside Green can therefore select Green.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/pickIndex.ts
- size: design
- cause: world AABB hit used without a box intersection test
- confidence: sure

## A box sunk out of sight can still be picked through the floor
- where: apps/guide-stoat/src/steps/45-3d/Room.tsx:75 (RoomApp)
- scenario: Drag Red down by more than one world unit using its Y handle, then clear the selection and click the floor above its submerged position. The renderer paints the slab over Red, but picking excludes the non-pickable floor before comparing ray hits and can select the invisible Red instead of clearing the selection.
- evidence: read
- severity: medium
- size: design
- cause: picking skips the slab as an occluder
- confidence: sure

## Center-distance sorting draws the wrong box on top even when the boxes are disjoint
- where: apps/guide-stoat/src/steps/45-3d/renderer.ts:136 (createRoomLayer)
- scenario: Move Red and Blue on the floor so their centers are about (0, 0.5, 0) and (1.1, 0.75, 0.45). Orbit to an eye near (4, 1.1, -10). A ray through (0.62, 0.7, -0.05) enters Blue there and reaches Red near z=0.30, but Blue's center is farther from the eye, so Red paints over Blue where their projections overlap. The boxes have a 0.1-unit gap on X.
- evidence: read
- severity: medium
- size: design
- cause: center distance substituted for depth at the projected overlap
- confidence: sure

## A face lying in the cut plane is returned on both sides
- where: apps/guide-stoat/src/steps/45-3d/cut.ts:35 (cutPolygon)
- scenario: Lower Red until its top face is flush with the floor at y=0. For the four corners of that top face, the floor-top cut has four zero distances. It returns the entire face in both over and under, although the documented under side excludes points at zero. The room then emits that face in both draw groups.
- evidence: read
- severity: low
- size: line
- cause: points on the plane are copied to both sides even for a fully coplanar face
- confidence: sure

## The Motion and Scene Motion resize seams move opposite to the pointer in RTL
- where: apps/guide-stoat/src/steps/41-motion/Motion.tsx:96 (MotionApp)
- scenario: Mount either demo in an RTL container with enough room to move the seam. Flex puts the sized pane on the left, so dragging the seam right should widen it. Both demos unconditionally pass invert, making a right drag shrink the left pane and move the seam left. ArrowRight also moves the seam left.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/42-scene-motion/SceneMotion.tsx
- size: function
- cause: resize direction assumes the trailing pane is on the physical right
- confidence: sure

## Files read

apps/guide-stoat/src/steps/39-renderer/shadow.ts
apps/guide-stoat/src/steps/41-motion/Motion.css
apps/guide-stoat/src/steps/41-motion/Motion.tsx
apps/guide-stoat/src/steps/41-motion/readout.ts
apps/guide-stoat/src/steps/42-scene-motion/BoxList.tsx
apps/guide-stoat/src/steps/42-scene-motion/PoseReadout.tsx
apps/guide-stoat/src/steps/42-scene-motion/SceneMotion.css
apps/guide-stoat/src/steps/42-scene-motion/SceneMotion.tsx
apps/guide-stoat/src/steps/42-scene-motion/camera.ts
apps/guide-stoat/src/steps/42-scene-motion/entrance.ts
apps/guide-stoat/src/steps/43-rig/PoseReadout.tsx
apps/guide-stoat/src/steps/43-rig/Walk.css
apps/guide-stoat/src/steps/43-rig/Walk.tsx
apps/guide-stoat/src/steps/43-rig/useWalkCycle.ts
apps/guide-stoat/src/steps/43-rig/walker.ts
apps/guide-stoat/src/steps/45-3d/Readout.tsx
apps/guide-stoat/src/steps/45-3d/Room.css
apps/guide-stoat/src/steps/45-3d/Room.tsx
apps/guide-stoat/src/steps/45-3d/cut.ts
apps/guide-stoat/src/steps/45-3d/renderer.ts

<!-- done: 5 findings, files read: 20 -->
