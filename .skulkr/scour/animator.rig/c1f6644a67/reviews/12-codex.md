## Joint selection throws when a joint's name matches another joint's axis
- where: packages/animator/src/rig/skeletonAxes.ts:24 (jointAxes)
- scenario: Name two joints `arm` and `arm.rotation`, then call `jointAxes(skeleton, ['arm.rotation'])`. The generic resolver sees the first joint's rotation axis and the second joint's path prefix and throws. This helper takes joint names and should return the second joint's five indexes.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: joint names resolved through the shared joint-and-axis namespace
- confidence: sure

## Nonuniform ancestor scaling makes IK reject reachable targets as out of reach
- where: packages/animator/src/rig/solveIk.ts:184 (solveIk)
- scenario: Under a parent scaled (2, 1), start an unrestricted two-link chain with both 10-unit links pointing along +y. Target (30, 0) relative to the chain pivot is reachable by folding to (15, 0) in parent space. The measured initial world reach is 20, so the solver straightens toward +x, returns a tip at (40, 0), and skips all further solving.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: current world-space link lengths used as a rotation-invariant reach bound
- confidence: sure

## CCD leaves a straight three-joint chain stuck on a reachable collinear target
- where: packages/animator/src/rig/solveIk.ts:216 (solveIk)
- scenario: Start three 10-unit links along +x with pivots at x=0, 10 and 20, and target (20, 0). The last joint skips because its goal is at its pivot. The others compute zero turns because the tip and goal lie on the same ray. All 32 sweeps repeat that pose, although a folded chain can reach the point.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: CCD has no way to leave a straight-chain stationary point
- confidence: sure

## IK blend example supplies the result wrapper where the hold needs the pose
- where: packages/animator/src/rig/solveIk.ts:96 (solveIk)
- scenario: Use the result of `solveIk` as `solved` in the illustrated hold. The result carries joint deltas under `solved.pose`. Passing the wrapper as `value` fails the pose type contract, and if unchecked, ordinary joint names read as missing and animate toward identity deltas.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: example omits result pose extraction
- confidence: sure

## Skinning reads inherited keys as joint weights
- where: packages/animator/src/rig/skin.ts:64 (skinPath)
- scenario: Pass a skin with own weights for `arm` and an enumerable inherited `leg` array, with motion supplied for `arm` only. Skinning throws for the inherited key. With both motions supplied, the inherited entry changes the blend. The edit helpers also enumerate inherited entries, even though they use own-key checks for individual joint names.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/skeletonEdits.ts, packages/animator/src/rig/weightEdits.ts
- size: function
- cause: inherited enumeration of a string-keyed weight record
- confidence: sure

## A large joint translation can collapse an origin-relative path
- where: packages/animator/src/rig/skin.ts:85 (skinPath)
- scenario: Skin a one-unit-wide rect near x=10,000,000 wholly to one joint, then translate that joint by 1,000,000,000. The rect is encoded relative to an origin near its bind location, and both deformed x coordinates round to the same float32 when measured from that old origin. A rigid translation should preserve the width.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: deformed coordinates quantized against a distant bind-pose origin
- confidence: sure

## Large finite skin weights overflow before normalization
- where: packages/animator/src/rig/skin.ts:74 (skinPath)
- scenario: A point at x=2 wholly weighted to an identity joint with weight 1e308 comes back at Infinity because the coordinate is multiplied by the unnormalized weight. Two 1e308 influences can also overflow their total, yielding incorrect joint shares and zeroing both other influences in a weight edit that should split the remaining share between them.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/weightEdits.ts
- size: function
- cause: weighted products and totals formed before rescaling finite weights
- confidence: sure

## A throwing child cancellation leaves the remaining stagger children running
- where: packages/animator/src/stagger.ts:76 (handleSupervisorCancel)
- scenario: Start two target tweens in one stagger and make the first target's setter throw when cancellation commits its current pose. Cancel the stagger. The animator retires the throwing child and the supervisor, but the second child keeps running because the cancellation loop exits on the first throw after clearing its child list.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: child teardown stops on the first exception
- confidence: sure

## A nested stagger loses the elapsed time of a late outer start
- where: packages/animator/src/stagger.ts:258 (runStagger)
- scenario: An outer item due at 100 ms is first processed at 150 ms and returns an inner stagger with delays 0 and 100 ms. The inner supervisor registers 50 ms ahead, but its starting scope resets the children's lateness to zero and its initial sleep adds 100 ms to the already advanced clock. The first child starts 50 ms behind and the second becomes due at outer time 250 ms instead of 200 ms.
- evidence: read
- severity: medium
- fix: packages/animator/src/supervisor.ts, packages/animator/src/engine/animatorApi.ts, packages/animator/src/engine/core.ts
- size: design
- cause: nested startup resets inherited lateness and schedules first wake from zero
- confidence: sure

## Removing future items during stagger startup leaves it registered forever
- where: packages/animator/src/stagger.ts:258 (runStagger)
- scenario: Pass a normal two-element array and have the first zero-delay item's factory remove the second item from that array. Live-array iteration skips the removed item, but the supervisor still expects two completions. When the only child ends, the supervisor waits forever with its cancel key active.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: completion count and enumeration use different versions of the caller's array
- confidence: sure

## Canceling a composite from its start event leaves the composite free to start children
- where: packages/animator/src/supervisor.ts:81 (supervisors)
- scenario: Register an animator watcher that calls `cancelKey('intro')` on the start event for a stagger with that key. Registration emits the event synchronously, before the stagger installs its onCancel hook. The supervisor leaves the table, but the stagger proceeds to start immediate children and has no registered clock to fire its delayed children.
- evidence: read
- severity: medium
- fix: packages/animator/src/stagger.ts
- size: design
- cause: supervisor publishes its start before composite lifecycle hooks are installed
- confidence: sure

## Float32 table rows lose the combined effect of individually small moves
- where: packages/animator/src/tableMoves.ts:94 (add)
- scenario: Use a Float32 shown array and start two linear 100 ms tweens on one row, each from 16,777,218 to its committed 16,777,216. Halfway through, both contribute +1. The table rounds each addition separately to 16,777,216, while the target read returns the representable combined value 16,777,218.
- evidence: read
- severity: low
- fix: packages/animator/src/targetTable.ts, packages/animator/src/engine/targetRead.ts
- size: function
- cause: per-move accumulation into the final float32 buffer
- confidence: sure

## IK's out-of-reach shortcut skips the correction needed after joint limits cut a turn
- where: packages/animator/src/rig/solveIk.ts:184 (solveIk)
- scenario: Start a two-link arm with 10-unit links, lock the elbow at +90 degrees, and target (25, 0). The shortcut points the shoulder along +x and leaves the tip at (10, 10). Turning the shoulder to -45 degrees would point the constrained arm at the target and reduce the miss from about 18 to about 11 units. The early return skips the CCD sweep that would make that correction.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: unconditional straight-chain shortcut ignores the result of limit clamping
- confidence: sure

## A fractional IK iteration cap permits more sweeps than requested
- where: packages/animator/src/rig/solveIk.ts:216 (solveIk)
- scenario: Give a reachable bent target to a three-joint chain with `iterations: 0.5`. Validation accepts the finite nonnegative count, then the sweep loop runs once and can change the pose. The documented maximum should be honored, or fractional counts should be rejected.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: integer sweep counter compared against an unvalidated fractional maximum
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

<!-- done: 14 findings, files read: 11 -->
