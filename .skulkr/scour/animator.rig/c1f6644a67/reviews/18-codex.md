## IK stalls farther from the target than necessary under an unevenly scaled parent
- where: packages/animator/src/rig/solveIk.ts:250 (sweep)
- scenario: Put a single solved joint under a parent scaled (2, 1), with tip (1, 0), initial rotation zero and target (1, 0.5). Its tip traces an ellipse. The solver points it along the target ray in parent space, producing rotation pi/4 and world tip approximately (1.414, 0.707). The target is inside the ellipse and therefore unreachable, but the returned point is also farther away than the tip at pi/3, which is (1, 0.866). Subsequent sweeps aim back to the same ray, so the solver reports a worse miss even with the default sweep budget.
- evidence: read
- severity: medium
- fix: packages/animator/src/rig/solveIk.ts
- size: function
- cause: parent-space aiming minimizes the wrong distance under anisotropic scale
- confidence: sure

## Rect polygons share a writable command buffer across conversions
- where: packages/animator/src/rig/skin.ts:47 (toSkinPolygon)
- scenario: Convert a rect for path editing and change the last command on the returned polygon to open the contour. The next unrelated rect conversion returns that edited command too. Both use the same writable Uint8Array, so edits also retroactively affect earlier converted rects.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/skin.ts
- size: line
- cause: shared writable command array
- confidence: sure

## Pausing a stagger during one initial start still invokes the other initial factories
- where: packages/animator/src/stagger.ts:290 (runStagger)
- scenario: Start three items with zero delay and pause the stagger by cancel key from the first child's start listener. The other two factories run synchronously anyway, including their start callbacks, before their child handles are paused. When the same items are due together on a later frame, fireDue leaves the remaining factories pending until resume.
- evidence: read
- severity: medium
- fix: packages/animator/src/stagger.ts
- size: function
- cause: eager starts bypass the due batch's pause handling
- confidence: sure

## A heterogeneous target stagger accepts options valid for only one of its targets
- where: packages/animator/src/staggerTypes.ts:96 (StaggerItemTweenOptions and StaggerItemSpringOptions)
- scenario: Stagger an array containing a numeric target and a numeric-vector target, with no explicit target override. A tween with a scalar to and a duration passes the numeric member of the distributed options union, and the corresponding spring has the same hole. The builder sends that scalar destination to the vector target too, where it cannot supply the vector's axes. The implicit-target overload should require options valid across the items.
- evidence: read
- severity: medium
- fix: packages/animator/src/staggerTypes.ts
- size: design
- cause: distributive conditional describes one union member at a time
- confidence: sure

## A throwing stagger factory can leave its own newly started animation running
- where: packages/animator/src/stagger.ts:274 (runStagger)
- scenario: An item factory starts a tween, then invokes item setup that throws before the factory returns the tween's handle. The catch cancels the supervisor and the previously returned children, but the tween from the throwing item remains registered and keeps ticking. The factory contract says a throw cancels the stagger with every item it has started.
- evidence: read
- severity: medium
- fix: packages/animator/src/stagger.ts
- size: design
- cause: child ownership begins only after the factory returns
- confidence: sure

## Files read

packages/animator/src/rig/skeletonAxes.ts
packages/animator/src/rig/skeletonEdits.ts
packages/animator/src/rig/skin.ts
packages/animator/src/rig/solveIk.ts
packages/animator/src/rig/types.ts
packages/animator/src/rig/weightEdits.ts
packages/animator/src/slew.ts
packages/animator/src/stagger.ts
packages/animator/src/staggerTypes.ts
packages/animator/src/supervisor.ts
packages/animator/src/tableMoves.ts

<!-- done: 5 findings, files read: 11 -->
