## The first page opens cropped in narrow frames
- where: apps/guide-stoat/src/steps/42-scene-motion/SceneMotion.tsx:117 (SceneMotionApp)
- scenario: Open the example in the supported 375 CSS pixel frame used by the narrow-frame test. The first page is 600 world units wide and the fixed 90% initial zoom makes it 540 CSS pixels wide, even before accounting for the list and seam. The page opens cropped instead of opening whole as the initial view promises.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: fixed initial zoom ignores measured canvas width
- confidence: sure

## A completely sunken box can be selected by clicking the floor
- where: apps/guide-stoat/src/steps/45-3d/Room.tsx:75 (RoomApp)
- scenario: Move Red straight down with its Y handle until its top is below the floor slab, then clear the selection and click the floor at Red's projected position. The renderer paints the slab in front of Red, but createPickNearest skips the non-pickable slab and returns Red. A click on the visible floor should clear the selection.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/45-3d/renderer.ts, apps/guide-stoat/src/steps/45-3d/roomScene.ts
- size: design
- cause: ray picking omits the opaque floor as an occluder
- confidence: sure

## Overlapping boxes can paint in the opposite order from ray picking
- where: apps/guide-stoat/src/steps/45-3d/renderer.ts:136 (createRoomLayer)
- scenario: With yaw near zero, pitch at 0.05 and distance 11, use Red's handles to move its center to about (1.35, 0.5, -0.95), leaving Blue at (0.5, 0.75, -1). The +Z faces overlap on screen. Red's front face is at z=-0.45 and Blue's is at z=-0.5, so a ray through the overlapping front faces reaches Red first. Red's center is farther from the eye, however, so Blue paints over Red there and clicking the visible Blue patch selects Red.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: whole-box center distance substitutes for depth at the pixel
- confidence: sure

## A box disappears when the camera enters it
- where: apps/guide-stoat/src/steps/45-3d/renderer.ts:55 (facesToward)
- scenario: Move Red's center to about (0, 0.5, 4) with the axis handles, orbit to yaw zero and minimum pitch, then dolly in to distance 4. The eye is near (0, 0.7, 4), inside Red. All six outward dot products are negative, which discards every face before near-plane clipping. The box vanishes even though its interior-facing surfaces in front of the near plane still intersect the camera's rays.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: exterior backface culling applied with eye inside the solid
- confidence: sure

## Picking a rotated box fits its unrotated rectangle
- where: apps/guide-stoat/src/steps/42-scene-motion/camera.ts:11 (easeCameraTo)
- scenario: Resize Start into a tall narrow box, rotate it 90 degrees with the canvas handles, zoom in and pick Start in the list. worldPoseOf returns the rotated pose with its unrotated width and height plus a rotation, but animateViewToBounds fits only x, y, width and height. The visibly wide box can be clipped horizontally or the fit can zoom out unnecessarily to accommodate the unrotated height.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: rotated pose passed as axis-aligned drawing bounds
- confidence: sure

## A face coincident with the clip plane appears in both halves
- where: apps/guide-stoat/src/steps/45-3d/cut.ts:35 (cutPolygon)
- scenario: Place the top of Red flush with the floor by setting its center y to -0.5 through the same scene pose API used by the renderer tests. All four top-face corner distances are zero. cutPolygon returns the complete face in both arrays, so cutByFloor submits it both under and over the slab. The contract assigns a polygon on the plane to over, and under should contain no face.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: zero-distance inclusion on both sides duplicates coplanar polygons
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

<!-- done: 6 findings, files read: 20 -->
