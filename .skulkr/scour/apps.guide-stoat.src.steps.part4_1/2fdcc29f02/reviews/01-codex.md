## Canceling a seam drag can erase the remembered pane width
- where: apps/guide-stoat/src/steps/41-motion/Motion.tsx:96 (MotionApp)
- scenario: Set the panel to 360 px in a wide frame, narrow the frame until useSplit clamps it to a smaller displayed width, then begin a seam drag and press Escape after moving. ResizeHandle replays the displayed starting width through onInput on cancel. That replaces dragged, so widening the frame now restores the clamped width instead of the last completed 360 px choice. The scene-motion list wires the same callbacks at line 123.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/42-scene-motion/SceneMotion.tsx
- size: function
- cause: preview and committed width share one state
- confidence: sure

## The split seam moves in the wrong direction in a right-to-left host
- where: apps/guide-stoat/src/steps/41-motion/Motion.tsx:96 (MotionApp)
- scenario: Embed the motion example in a right-to-left page. The flex row places the panel to the left of the seam, where dragging the seam right should grow the panel. The hard-coded invert still subtracts a positive horizontal delta, so the seam follows the drag in reverse. The scene-motion list uses the same layout and hard-coded invert at line 123.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/42-scene-motion/SceneMotion.tsx
- size: function
- cause: resize direction assumes physical right pane
- confidence: sure

## Clearing a box label leaves a nameless option in the box list
- where: apps/guide-stoat/src/steps/42-scene-motion/BoxList.tsx:12 (boxesOf)
- scenario: Double-click Start's label, delete its text, and commit. The existing label node can have empty text. Its presence bypasses the ID fallback, so ItemList renders an empty option that can still receive keyboard focus and trigger camera movement.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fallback checks label presence alone
- confidence: sure

## The rotated green box can be selected by clicking empty space next to it
- where: apps/guide-stoat/src/steps/45-3d/Room.tsx:75 (RoomApp)
- scenario: Orbit high enough to see the footprint of the green box and click within a corner of its world-aligned bounding box outside the projected green faces. The picker accepts a ray through that bounding volume and selects Green although the renderer paints only the floor there.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/pickIndex.ts
- size: design
- cause: axis-aligned broad-phase hit used as exact box hit
- confidence: sure

## The room can select a box through the opaque floor
- where: apps/guide-stoat/src/steps/45-3d/Room.tsx:75 (RoomApp)
- scenario: Use the Y handle to lower Red fully below the slab while keeping it within the floor footprint. Clear selection and click the floor over Red. The room renderer draws the slab over Red, but the picker excludes the non-pickable floor from the ray hits and selects the buried box. A click on the visible floor should clear selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: floor excluded from ray occlusion
- confidence: sure

## Moving a box around the camera can make it vanish when the eye enters it
- where: apps/guide-stoat/src/steps/45-3d/renderer.ts:55 (facesToward)
- scenario: Dolly in, use the axis handles to raise a box into the camera's orbit, then orbit the eye through it. While the eye is inside the cube every outward-normal dot product is negative, so no face reaches the near-plane clipper and the whole box disappears. The rendering path promises to keep the visible portions when a face crosses the near plane, but cannot draw the interior faces in this state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: exterior-only culling before near-plane clipping
- confidence: likely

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
