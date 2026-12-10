## Perspective culling drops targets that are within the pixel reach
- where: packages/kernel3d/src/snap/session3d.ts:206 (worldPerPx)
- scenario: In a shallow ground view with the eye at (0, 0.5, 10), looking along −z, and a 500 px focal length, a ground probe at (0, 0, 0) is about 4.2 px from (0, 0, −2). With an 8 px reach and a small box centered on that second point, the box center and its z alignment plane should be eligible. The world query reaches only 0.16 units and drops both.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/sources.ts
- size: design
- cause: transverse pixel scale used as a bound on depth displacement
- confidence: sure

## Constrained snaps collect targets around the unconstrained pointer
- where: packages/kernel3d/src/snap/session3d.ts:182 (candidatesOf)
- scenario: Shift-drag a moving box by a ground delta of (3, 0, 1), which locks to the x axis. Put a small target box at a moving corner's position plus (3, 0, 0), with a world query radius under 0.5. The target corner is exactly on the constrained result, but its source searches around the probe shifted by (3, 0, 1) and discards it before the resolver measures reach from the constrained result.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: source and resolver use different reach origins
- confidence: sure

## An axis drag reports stale snap marks when the pointer ray misses
- where: packages/kernel3d/src/snap/session3d.ts:65 (createSession3d)
- scenario: Snap an axis drag to a marked box target, then move the pointer past the horizon of its casting plane. The axis move intentionally keeps its last landing, but the session clears the mark store and returns the old outcome still containing its marks and held flag. The two outputs disagree about whether the current frame has a snap, including if the user suspends snapping on that frame.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: cached outcome includes previous frame snap status
- confidence: sure

## An axis drag can move off-axis before its first successful cast
- where: packages/kernel3d/src/snap/session3d.ts:65 (createSession3d)
- scenario: Start a z-axis drag with an oblique camera. Before its first move, replace the camera with a level view looking along z from above the node. The axis frame now has no facing plane, and because no landing has been cached, the session returns the raw input without a landing. The axis wrapper's unsourced session also fails, so pose translation uses its regular level-plane drag and a horizontal pointer move shifts the node in x. A failed axis cast should leave the node in place.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: first failed axis cast returns the regular move fallback
- confidence: sure

## Dolly subtracts the routed pane offset twice
- where: packages/kernel3d/src/tools.ts:177 (cameraDollyAction)
- scenario: Set up a routed view at canvas offset (300, 50) with a matching camera dep origin. Wheel or use a WebKit trackpad pinch at the center of its 800 × 600 pane. The dispatcher passes view-local coordinates (400, 300), then the action subtracts (300, 50) again and dollies around (100, 250). The camera target shifts even though the gesture was centered.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/actionParamSchema.ts, packages/kernel3d/src/cameraDep.ts, packages/kernel3d/src/createCameraDep.ts, packages/kernel3d/src/tools.test.ts
- size: function
- cause: view-local event coordinates treated as canvas-local
- confidence: sure

## Wheel dolly drops samples when camera writes are batched
- where: packages/kernel3d/src/tools.ts:177 (cameraDollyAction)
- scenario: Use a React-backed camera dep whose getter updates at render, as in Kernel3dDemo. Deliver two centered wheel events with deltaY 100 before the next render. Both run from distance 10 and queue distance 10 × exp(0.15), so the rendered result includes only one step. The distance should be 10 × exp(0.30). Incremental WebKit pinch samples have the same problem.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/cameraDep.ts, packages/kernel3d/src/createCameraDep.ts
- size: design
- cause: relative dolly samples read a stale camera
- confidence: sure

## An orbit drops part of the drag when an earlier camera write becomes visible
- where: packages/kernel3d/src/tools.ts:63 (cameraStepper)
- scenario: A render-backed dep still returns the initial camera during drags to 10 and 20 px. Its next read exposes the camera from 10 px while the 20 px write is pending. On the move to 30 px, the stepper mistakes that earlier write for an external update and applies only the last 10 px to it. The resulting yaw reflects 20 px of movement instead of 30 px.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: delayed-write detection tracks only the latest requested camera
- confidence: sure

## Orbit and pan ignore movement delivered with pointer release
- where: packages/kernel3d/src/tools.ts:87 (dragCamera)
- scenario: Drag to 20 px and release at 35 px when there is no intervening move event. The dispatcher delivers the 35 px cumulative delta to the end callback, but the handle only implements onMove. The camera stops at the 20 px pose rather than reaching the release position.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: final drag sample is never applied
- confidence: sure

## Descendant expansion throws on a wide group
- where: packages/kernel3d/src/world.ts:107 (withDescendants)
- scenario: In a CAD or point-mark scene, exclude one imported group with 200,000 direct children from snap targets. The traversal spreads its children into a single push call, exceeding the argument limit on engines such as V8 and throwing during candidate collection. The traversal should return the group and its children.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: scene-sized array spread into function arguments
- confidence: sure

## Files read
packages/kernel3d/src/snap/session3d.ts
packages/kernel3d/src/snap/sources.ts
packages/kernel3d/src/testScene.ts
packages/kernel3d/src/toolSets.ts
packages/kernel3d/src/tools.ts
packages/kernel3d/src/world.ts
<!-- done: 9 findings, files read: 6 -->
