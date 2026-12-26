## Two zoom readouts sharing an animator interrupt each other's springs
- where: apps/guide-stoat/src/steps/41-motion/readout.ts:50 (useReadout)
- scenario: Add a second zoom readout to Motion using the same animator, following MotionApp's one-animator setup. Move the first slider from 100 to 400 and move the second slider before the first settles. The second spring takes the same cancellation key and stops the first, which should continue toward 400 on its own target. Either Stop button can likewise cancel the other readout's spring.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cancellation key shared across hook instances
- confidence: sure

## Clicking the floor can select a box that has sunk out of sight
- where: apps/guide-stoat/src/steps/45-3d/Room.tsx:75 (RoomApp)
- scenario: Use Red's Y handle to lower its center to about y = −0.7 without moving it horizontally, then clear the selection and click the floor at the projected center of the submerged box. The slab covers Red along that ray. The pick index skips the non-pickable floor and still returns Red behind it, so the floor click selects Red instead of clearing the selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: picking treats the opaque slab as transparent
- confidence: sure

## Overlapping boxes can draw in the opposite order from the ray pick
- where: apps/guide-stoat/src/steps/45-3d/renderer.ts:136 (createRoomLayer)
- scenario: At the home camera, drag Red to about x = 1.4, z = −1.1 while keeping its y = 0.5. Blue remains at (0.5, 0.75, −1). A ray through Blue's front face near (0.97, 0.5, −0.5) enters Blue before Red, but Red's center is closer to the eye, so its face paints over Blue there. Clicking that red pixel selects Blue. Overlapping surfaces should be ordered by their depth at the pixel.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: whole-box depth sort by center distance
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

<!-- done: 3 findings, files read: 20 -->
