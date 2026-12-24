## Rectangle conversions share a writable command buffer
- where: packages/animator/src/rig/skin.ts:46 (toSkinPolygon)
- scenario: Convert two rectangles to editable polygons and set the first polygon's closing command to PATH_L. The second polygon and all future rectangle conversions now also have that command and lack the coordinate pair it requires. Each result should have independently editable commands.
- evidence: read
- severity: medium
- size: line
- cause: shared mutable typed array
- confidence: sure

## IK can stall away from the nearest point under uneven scaling
- where: packages/animator/src/rig/solveIk.ts:176 (createChain)
- scenario: Solve one child joint beneath a parent scaled (2, 1), with both pivots at the origin, tip (1, 0), target (2, 1), and no limits. Every sweep aims along the same parent-space ray at 45 degrees, giving world tip (1.414, 0.707) about 0.655 from the goal. Turning to 30 degrees gives (1.732, 0.5), about 0.567 away. The nudge returns to the same radial solution on the next sweep, although the reported skeleton-space distance can improve.
- evidence: read
- severity: medium
- size: design
- cause: parent-space angular alignment minimizes the wrong distance
- confidence: sure

## Staggered callback springs drop their custom interpolator
- where: packages/animator/src/stagger.ts:361 (makeBuilder)
- scenario: Use the callback form of .spring to animate an object with an interpolate function that defines how to blend its fields. The public options accept the function, but the child spring receives no interpolate option and cannot produce the caller's specified intermediate values.
- evidence: read
- severity: medium
- size: line
- cause: interpolate omitted when forwarding options
- confidence: sure

## Skinning can collapse a small shape after a long translation
- where: packages/animator/src/rig/skin.ts:103 (skinPath)
- scenario: Skin a quarter-unit rectangle at x = 10,000,000 to one joint and translate that joint left by 10,000,000 units. The bind polygon has a local origin and retains its width. The moved points lie near zero, but the result keeps the far-away bind origin, so the two x coordinates round to the same Float32 offset. The translated rectangle should keep its width.
- evidence: read
- severity: medium
- size: function
- cause: unconditional reuse of the bind-pose origin
- confidence: sure

## A collapsed parent prevents IK from reaching points still on its visible axis
- where: packages/animator/src/rig/solveIk.ts:171 (createChain)
- scenario: Animate a parent to scale (1, 0), then solve its child at the origin with a local tip (10, 0), starting at rotation zero, to reach (5, 0). A 60-degree turn reaches the target exactly even under the collapsed parent, but every aim exits when the parent cannot be inverted. The stall nudge can only try its fixed half-radian turn, leaving the target unreached.
- evidence: read
- severity: medium
- size: design
- cause: aiming requires an invertible parent transform
- confidence: sure

## A stagger started late fires already-due items in array order
- where: packages/animator/src/stagger.ts:289 (runStagger)
- scenario: Nest a stagger with item delays [10, 0] in an outer item that starts 12 ms late. The inner stagger calls the 10 ms factory first. If those items instead become due together on an ordinary frame, fireDue sorts them and calls the 0 ms factory first. A caller that records item starts or uses those factories to claim the same cancel key gets a different result depending on nesting and frame timing.
- evidence: read
- severity: medium
- size: function
- cause: initial catch-up bypasses delay ordering
- confidence: sure

## Mixed target and ordinary items can typecheck without a target selector
- where: packages/animator/src/staggerTypes.ts:96 (StaggerItemTweenOptions / StaggerItemSpringOptions)
- scenario: Give stagger an array typed (Target<number> | string)[] that contains a numeric target and the string 'caption'. Its implicit-target overload accepts .tween({ to: 1, ms: 100 }) and .spring({ to: 1 }) because the conditional distributes and discards the string branch. Both calls then throw in the builder's preflight. The type should require an explicit target selector for this array.
- evidence: read
- severity: medium
- size: design
- cause: distributive conditional tests for any target member
- confidence: sure

## A stagger can wait on its own completion
- where: packages/animator/src/stagger.ts:280 (runStagger)
- scenario: A delayed factory selects a handle saved in a variable that was assigned the stagger's returned handle. The ownership check accepts the handle, then the stagger counts it as a running child and subscribes to its own completion. The stagger stays active and asleep until externally canceled. It should reject its own handle as an invalid child.
- evidence: read
- severity: low
- size: line
- cause: animator ownership check permits the supervisor's own id
- confidence: sure

## Cleanup can replace the error thrown by a stagger factory
- where: packages/animator/src/stagger.ts:277 (runStagger)
- scenario: Let an item's factory throw after a previous item started a tween whose onCancel also throws, such as a cleanup callback that calls a failing setter. The stagger retires and cancels its children, but cancel throws the cleanup error before the catch can propagate the factory error promised by createStagger.
- evidence: read
- severity: low
- size: function
- cause: throwing cleanup runs before the original error is rethrown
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

<!-- done: 9 findings, files read: 11 -->
