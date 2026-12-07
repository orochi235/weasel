## IK declares a reachable target out of reach under nonuniform parent scale
- where: packages/animator/src/rig/solveIk.ts:184 (solveIk)
- scenario: Put a two-link unit-length arm under a parent scaled (2, 1). Start both links pointing up and target (3, 0) from the chain root. The current world lengths sum to 2, so the solver straightens to (4, 0) and exits. The target is (1.5, 0) in parent space and is reachable by bending the arm.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: reach estimated from pose-dependent world lengths
- confidence: sure

## CCD stalls on a straight chain aimed at a reachable closer target
- where: packages/animator/src/rig/solveIk.ts:216 (solveIk)
- scenario: Start three unit links along +x and target (2.5, 0). Every pivot sees both the target and the tip along +x, so each CCD update is zero and all 32 default sweeps leave the tip at (3, 0). Rotating the first and third links to equal and opposite world angles with cosine 0.75 reaches (2.5, 0).
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: no escape from collinear CCD stagnation
- confidence: sure

## IK's unreachable shortcut skips improving the pose when a limit blocks straightening
- where: packages/animator/src/rig/solveIk.ts:185 (solveIk)
- scenario: Use two unit links and lock the elbow at +90 degrees. For target (3, 0), the shortcut aims the first link at +x and leaves the tip at (1, 1). Rotating the shoulder by -45 degrees puts the tip at (sqrt(2), 0), closer to the target while honoring the limit.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: early exit ignores limit-blocked aiming
- confidence: sure

## An axis-like joint name makes jointAxes throw for a valid joint
- where: packages/animator/src/rig/skeletonAxes.ts:24 (jointAxes)
- scenario: Name two joints knee and knee.rotation, then ask jointAxes(skeleton, ['knee.rotation']) for the latter joint's axes. The generic resolver sees the former joint's rotation as an exact match and the latter joint's axes as path matches, so it throws instead of returning the latter joint's five indexes.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: joint names resolved as generic axis references
- confidence: sure

## Skin processing treats inherited weights as joint entries
- where: packages/animator/src/rig/skin.ts:64 (skinPath)
- scenario: Supply a skin with an own arm array and an enumerable array on its prototype. skinPath attempts to find motion for the inherited name and throws if it has none. jointShares divides by inherited weights, while dropSkinJoints checks only own entries before deciding whether to copy and then copies inherited entries into the result. Skin editing and application should use the same own joint entries.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/weightEdits.ts, packages/animator/src/rig/skeletonEdits.ts
- size: line
- cause: for-in enumerates prototype properties
- confidence: sure

## Normalizing large finite weights can turn skinned coordinates into NaN
- where: packages/animator/src/rig/skin.ts:73 (skinPath)
- scenario: Give two joints finite weights of 1e308 each at a point with x = 2 and identity motions. The numerator and denominator overflow, so x becomes NaN instead of 2. The same weights produce zero shares in jointShares and can erase the other influences when setJointWeights rescales them.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/weightEdits.ts
- size: function
- cause: unscaled sums and weighted products overflow
- confidence: sure

## A stagger can start orphan children after its start listener cancels it
- where: packages/animator/src/supervisor.ts:81 (supervisors)
- scenario: Watch for a stagger's start event and cancel it by its cancel key from that listener. Registration emits start synchronously before the composite can install its cancellation callback. The supervisor is removed, but stagger setup continues and starts its immediate children. The returned handle cannot cancel those children because its supervisor has already left the table.
- evidence: read
- severity: medium
- fix: packages/animator/src/stagger.ts, packages/animator/src/engine/table.ts
- size: design
- cause: lifecycle hooks installed after synchronous registration events
- confidence: sure

## A throwing child cancellation leaves the remaining stagger children running
- where: packages/animator/src/stagger.ts:76 (CompositeHandle.handleSupervisorCancel)
- scenario: Start two concurrent target animations in one stagger, then cancel it while the first target's setter throws on the cancellation commit. The first child and parent are retired, but the loop aborts before canceling the second child. The second child keeps running after the group is gone and a repeat cancellation cannot reach it.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: cancellation loop aborts at the first error
- confidence: sure

## Stagger counts sparse-array holes as children that never finish
- where: packages/animator/src/stagger.ts:251 (runStagger)
- scenario: Stagger a three-slot array with only index 2 populated. Once the populated child's animation ends, outstanding is still two because the initial count includes holes that forEach skipped. The stagger stays registered and active indefinitely.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: total uses array length while dispatch skips holes
- confidence: sure

## A nested stagger loses the elapsed time it inherited from a late frame
- where: packages/animator/src/stagger.ts:258 (runStagger)
- scenario: An outer item is due at 100 ms and its first eligible frame arrives at 150 ms. The factory starts an inner stagger with children scheduled at offsets 0 and 100 ms. The inner supervisor registers at virtual time 50, but its immediate child starts at 0 and waitFrom(0) sets the next wake for inner time 150. The immediate child should start 50 ms in and the next child should be due at outer time 200 ms instead of 250 ms.
- evidence: read
- severity: medium
- fix: packages/animator/src/supervisor.ts, packages/animator/src/engine/core.ts
- size: function
- cause: nested setup assumes its registered clock starts at zero
- confidence: sure

## A stagger can mistake another animator's child for an already completed animation
- where: packages/animator/src/stagger.ts:273 (runStagger)
- scenario: Return a running tween from a second animator in a one-item stagger, with a tween id the parent animator has never issued. The parent's completion lookup fires immediately because that id is absent locally, so the stagger finishes and drops the child. The child continues playing and the composite can no longer cancel it. The factory accepts an AnimationHandle without an ownership constraint.
- evidence: read
- severity: low
- fix: packages/animator/src/staggerTypes.ts, packages/animator/src/engine/animatorApi.ts
- size: design
- cause: completion lookup uses an animator-local numeric id without owner identity
- confidence: sure

## Moving a skinned shape far from its bind origin can collapse its geometry
- where: packages/animator/src/rig/skin.ts:85 (skinPath)
- scenario: Skin a unit-width polygon measured from an explicit origin and translate every point by 2^25 along x. The output retains the old origin, so adjacent x coordinates of 2^25 and 2^25 + 1 round to the same Float32 value. Re-centering near the moved points can preserve the width.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: output is quantized against the bind origin even after large translations
- confidence: sure

## Float32 table rows round each move before the next move is added
- where: packages/animator/src/tableMoves.ts:99 (createTableMoves.add)
- scenario: Use a Float32 shown array and a row committed at 16777216. Run two linear tweens from 16777218 to the same committed value so each provides an offset of +1 at the midpoint. Adding each offset through shown rounds each sum back to 16777216, although summing first gives the representable value 16777218.
- evidence: read
- severity: medium
- fix: packages/animator/src/targetTable.ts
- size: function
- cause: compositing uses the rounded output as its accumulator
- confidence: sure

## Long-running target tables stop adding multiple moves on the same row
- where: packages/animator/src/tableMoves.ts:90 (createTableMoves.add)
- scenario: Once the table reaches pass 2147483648, run two simultaneous destination animations on one row. The first move stores that pass in an Int32Array, which records -2147483648. The second treats the row as fresh again and overwrites the first contribution. The same mismatch also drops ordinary voice contributions already written by the table pass.
- evidence: read
- severity: low
- fix: packages/animator/src/targetTable.ts
- size: line
- cause: unbounded pass counter compared against signed 32-bit stamps
- confidence: sure

## Stagger invokes function-valued tween endpoints as per-item callbacks
- where: packages/animator/src/stagger.ts:288 (resolvePerItem)
- scenario: Use an onTick tween whose values are functions and supply an interpolator that switches between those functions. Direct animator.tween passes the endpoint functions to the interpolator. The stagger builder invokes both endpoints with the item and index first, so the interpolator receives their return values and the endpoint functions can run before any tick. StaggerPerItem explicitly accepts either a T value or an item callback, which collide when T is callable.
- evidence: read
- severity: low
- fix: packages/animator/src/staggerTypes.ts
- size: design
- cause: callable values and per-item callbacks share the same runtime representation
- confidence: sure

## A stagger's onTick overload can accept values incompatible with its implicit target
- where: packages/animator/src/staggerTypes.ts:113 (StaggerBuilder.tween)
- scenario: Give stagger an array of Target<number> items and call tween with string endpoints, a string interpolator and a string onTick. The onTick overload accepts the call. At runtime the builder selects the item as a numeric target and the tween rejects the string endpoint. The overload needs to match the implicit target's value type or actually select callback-only playback.
- evidence: read
- severity: medium
- fix: packages/animator/src/stagger.ts
- size: design
- cause: callback overload ignores the implicit target chosen at runtime
- confidence: sure

## Mutating the input array from an immediate factory can keep the stagger alive forever
- where: packages/animator/src/stagger.ts:258 (runStagger)
- scenario: Pass a dense two-item array with zero delay. Have the first factory remove the second item from that array. The initial count is two, but forEach consults the live array and skips the deleted item. Once the first child finishes, the stagger remains active with an outstanding child that cannot start.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: outstanding count and dispatch read the input array at different times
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
<!-- done: 17 findings, files read: 11 -->
