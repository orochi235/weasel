## A snap can hold a point beyond the camera's far plane
- where: packages/kernel3d/src/snap/session3d.ts:107 (createSession3d)
- scenario: Use a camera with a short far clip distance and a custom point source with unlimited reach, as in the session test for a target behind the camera. Place the offered target on the move plane just beyond the far clip plane. The resolver sees a finite screen position, accepts the target, and returns a held landing where the renderer clips the object and its point mark. A target outside the view's depth range should not pull the move there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: perspective sight vector used for an orthographic camera
- confidence: sure

## Folded containers disappear from box and alignment snapping
- where: packages/kernel3d/src/snap/session3d.ts:203 (offeringOf)
- scenario: Give a group a world box and a visible LOD rung that draws the group as one item in place of its children. The rendered group can be picked, but during a nearby snapped move, its ID goes into the exclusion list and both built-in box sources omit the group's box along with its hidden descendants. The visible group should remain a target on its box.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/sources.ts, packages/kernel3d/src/snap/boxIndex.ts
- size: function
- cause: same exclusion applied to hidden descendants and the visible container
- confidence: sure

## Replacing a view's LOD record can leave snap exclusions stale
- where: packages/kernel3d/src/snap/session3d.ts:202 (offeringOf)
- scenario: Keep a snap session active while the host replaces its LOD record and the new record completes its first walk. If the old record was also on generation 1, the replacement can draw a previously folded group in full while the session still excludes its descendants. The cache returns the old offering and its lookup still closes over the old record.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cache key omits LOD record identity
- confidence: sure

## An orbit can overwrite a reset to a camera it already displayed
- where: packages/kernel3d/src/tools.ts:65 (cameraStepper)
- scenario: With a synchronous camera dep, orbit to camera A, save that camera as the dep's home, and continue the drag to camera B. Invoke home and move the pointer again. A is still the first entry in the write list, so the stepper treats the reset as a delayed write and computes from the original drag camera. The next move should apply only the incremental motion from B's input position to the reset camera A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: historical writes outrank synchronous acknowledgement
- confidence: sure

## A deferred camera dep can accumulate every write of a long gesture
- where: packages/kernel3d/src/tools.ts:76 (cameraStepper)
- scenario: A React-controlled host such as Lines3dDemo can defer publishing camera state while camera move events continue to write. For as long as the dep returns the previous camera, the stepper retains each intermediate camera and scans the growing list on each event. Only a subsequent observed write or external replacement prunes that history, so storage grows with the number of events during a render stall.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unbounded retention of unacknowledged cameras
- confidence: sure

## Files read

packages/kernel3d/src/snap/session3d.ts
packages/kernel3d/src/snap/sources.ts
packages/kernel3d/src/testScene.ts
packages/kernel3d/src/toolSets.ts
packages/kernel3d/src/tools.ts
packages/kernel3d/src/world.ts

<!-- done: 5 findings, files read: 6 -->
