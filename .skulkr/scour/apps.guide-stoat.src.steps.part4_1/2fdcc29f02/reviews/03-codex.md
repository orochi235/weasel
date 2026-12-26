## A face on the cut plane is returned twice
- where: apps/guide-stoat/src/steps/45-3d/cut.ts:35 (cutPolygon)
- scenario: Pass a square lying flat on y = 0 to cutPolygon with signed distance p.y. Every corner is appended to both outputs, although the function assigns distance zero to over. The room renderer can consequently emit the same face in both passes when a box face is aligned with a floor plane, for example after moving a box out past an edge and setting its top at floor level.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing coplanar-only case
- confidence: sure

## Clicking the floor can select a box fully hidden under it
- where: apps/guide-stoat/src/steps/45-3d/Room.tsx:75 (RoomApp)
- scenario: Use the Y handle to lower Red until its top is below the slab, deselect, then click the slab over Red's projected position. The layer paints the opaque slab over Red, but the ray picker skips the unpickable floor and still returns Red. A click on that floor pixel should clear the selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ray picking omits the floor as an occluder
- confidence: sure

## Distance to box centers can reverse visible depth for separate boxes
- where: apps/guide-stoat/src/steps/45-3d/renderer.ts:136 (createRoomLayer)
- scenario: Translate Red to (4.5, 1, 0) and Blue to (3.49, 1, 0.5), and keep the home camera with eye approximately (5.45, 5.77, 7.97). The boxes are separated in X. A ray through (4.01, 1.2, 0.35) inside Red continues into Blue, so Red should cover Blue there. Red's center is farther from the eye, so its faces are painted first and Blue covers them.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: a single order based on radial center distance
- confidence: sure

## A box vanishes when the camera enters it
- where: apps/guide-stoat/src/steps/45-3d/renderer.ts:55 (facesToward)
- scenario: Orbit near a box and Shift-drag to pan the camera into it, or move a box around the eye with the axis handles. From inside, every face fails the eye-facing test, so no geometry reaches the near-plane clipper. The renderer's documented inside-box case should keep the part of the box in front of the near plane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exterior back-face culling also applied from inside
- confidence: sure

## The scene-motion list can grow the canvas row beyond the example
- where: apps/guide-stoat/src/steps/42-scene-motion/SceneMotion.css:38 (.scene-motion-list)
- scenario: Duplicate Start outside the lane repeatedly with the draw preset's duplicate shortcut. The box list adds a row per copy and has no height or scrolling constraint. Its natural height grows the entire row while the canvas remains 340 px high, leaving blank space beneath the canvas and pushing the pose readout out of the frame. The list should scroll within the canvas row so the readout stays available during edits.
- evidence: read
- severity: low
- fix:
- size: line
- cause: an unbounded list sets the flex row's cross size
- confidence: sure

## The scene-motion opening view cuts off the first page at narrow widths
- where: apps/guide-stoat/src/steps/42-scene-motion/SceneMotion.tsx:31 (START_VIEW)
- scenario: Open the chapter in a 320 px frame, a supported narrow layout for the split. The canvas gets roughly half the row, but the initial scale remains 0.9, so the 600-unit first page needs 540 px before the left inset. The opening view shows only its left part despite the declared whole-page framing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed initial zoom ignores the measured canvas
- confidence: sure

## The walk cycle draws the back toe through the ground
- where: apps/guide-stoat/src/steps/43-rig/walker.ts:64 (LEG_PATH)
- scenario: Scrub the stock walk cycle to its first key. The back shin bends 0.65 radians from vertical in total. The outside bottom toe is 19 units ahead of the ankle in the bind pose, so skinning puts it around y = 216, below the floor at y = 210. The ground is drawn first, leaving the penetrated toe visible. The same configuration recurs for the front foot at 600 ms.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/43-rig/walk-cycle.json
- size: function
- cause: stride keys omit toe clearance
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

<!-- done: 7 findings, files read: 20 -->
