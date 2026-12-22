## Straightening skips a joint that can swing the tip when the next pivot coincides
- where: packages/animator/src/rig/solveIk.ts:197 (straighten)
- scenario: Use a root and a child both at (0, 0), fix the child's rotation delta at 0, and give it local tip (10, 0). A target at (0, 20) should leave the tip at (0, 10). The root is asked to aim using the coincident child pivot and makes no turn. The child hits its limit and CCD can recover, but with the documented iterations: 0 the solver returns (10, 0) even though the root could perform the entire straightening turn.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/solveIk.ts
- size: function
- cause: zero-length link used as aiming vector
- confidence: sure

## CCD can move the tip farther away under a nonuniform parent scale
- where: packages/animator/src/rig/solveIk.ts:173 (createChain.aim)
- scenario: A single rotating joint sits at the origin under a parent scaled (2, 1). With tip (1, 0), zero initial rotation, and target (4, 1), the initial world distance is sqrt(5). The solver aims toward local (2, 1), putting the tip at approximately (1.789, 0.447) and increasing world distance to 2.279. Further sweeps settle at that farther pose. For a drag reaching beyond the scaled limb, the nearest point on the world ellipse requires a different angle.
- evidence: read
- severity: medium
- fix: packages/animator/src/rig/solveIk.ts
- size: function
- cause: local aiming minimizes a different distance
- confidence: sure

## A mixed target list accepts a destination valid for only one target type
- where: packages/animator/src/staggerTypes.ts:96 (StaggerItemTweenOptions, StaggerItemSpringOptions)
- scenario: Stagger a list typed as (Target<number> | Target<{ x: number }>)[] containing both kinds and call .spring({ to: 10 }). The distributive options type accepts the number branch, then the runtime gives 10 to the object target as well. That spring rejects the mismatched shape. The same overload construction permits mismatched tween destinations and callbacks.
- evidence: read
- severity: medium
- fix: packages/animator/src/staggerTypes.ts
- size: design
- cause: distributive options over heterogeneous items
- confidence: sure

## Already-due nested items start out of delay order
- where: packages/animator/src/stagger.ts:267 (runStagger)
- scenario: A parent stagger starts a nested stagger 30 ms late. The nested stagger's delay function returns 20 for the first item and 10 for the second. Both are due, so opening starts the 20 ms factory first. If the same nested stagger starts on time and its next frame reaches 30 ms, fireDue sorts the batch and starts the 10 ms factory first. Factory side effects and animation replacement can therefore run in opposite orders for the same cue schedule.
- evidence: read
- severity: medium
- fix: packages/animator/src/stagger.ts
- size: function
- cause: unsorted opening batch
- confidence: sure

## Items due at opening still start after an earlier factory pauses the stagger
- where: packages/animator/src/stagger.ts:289 (runStagger)
- scenario: Start a two-item stagger with zero delay and a cancel key. Have the first factory call animator.pauseKey with that key before returning its tween. The second factory still runs immediately, including any initial target writes or side effects. When the same two factories come due together after opening, fireDue parks the second until resume.
- evidence: read
- severity: medium
- fix: packages/animator/src/stagger.ts
- size: function
- cause: opening skips the per-item pause check
- confidence: sure

## A delayed factory can leave its stagger waiting on itself forever
- where: packages/animator/src/stagger.ts:281 (runStagger)
- scenario: Capture the stagger handle and return it as a delayed factory's AnimationHandle, for example after accidentally returning the outer handle from a closure. The ownership check passes, and the stagger installs a completion watch on itself. Once all other items are done, the stagger remains active with no future cue because the watch fires only after the stagger leaves.
- evidence: read
- severity: low
- fix: packages/animator/src/stagger.ts
- size: line
- cause: self-dependency accepted as a child
- confidence: sure

## A cleanup error replaces the factory error the stagger promises to propagate
- where: packages/animator/src/stagger.ts:278 (runStagger)
- scenario: A factory starts a tween whose onCancel throws, and the next factory throws a different error, such as an invalid destination. The stagger tears down its children, but composite.cancel throws the first child's cleanup error before the original factory error can be rethrown. The caller loses the cause of the failed start.
- evidence: read
- severity: low
- fix: packages/animator/src/stagger.ts
- size: line
- cause: throwing cleanup masks original exception
- confidence: sure

## Rebasing a skinned path moves its implicit start to the new coordinate origin
- where: packages/animator/src/rig/skin.ts:103 (skinPath)
- scenario: Skin a polygon whose command stream starts with L, with its only explicit point at (10, 0) and no origin. Geometry starts the segment at implicit (0, 0), as documented by geom's joinPaths implementation. Translate the weighted point to (20010, 0). Skinning assigns origin (20010, 0) and keeps the leading L, so the implicit start jumps to the endpoint and the segment collapses. The implicit start has no weight index and should stay in place.
- evidence: read
- severity: medium
- fix: packages/animator/src/rig/skin.ts
- size: function
- cause: origin change with an implicit move
- confidence: sure

## A skinned path keeps a faraway rest origin after translating into a different region
- where: packages/animator/src/rig/skin.ts:103 (skinPath)
- scenario: Put a small path around x=20000 so its builder stores a local origin, then translate all points through one joint to around x=40000. A real large-canvas animation can zoom into the translated shape. The result retains the rest origin and stores float32 offsets around 20000, losing subpixel detail that geom's documented origin threshold is designed to preserve. An equivalent path built at its final position keeps the detail.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/skin.ts
- size: function
- cause: origin selected from the rest pose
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
