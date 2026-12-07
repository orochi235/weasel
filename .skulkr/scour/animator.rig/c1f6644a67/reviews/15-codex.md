## IK declares reachable targets out of reach under a nonuniformly scaled parent
- where: packages/animator/src/rig/solveIk.ts:184 (solveIk)
- scenario: Put a two-link unit chain under a parent scaled by (2, 1), with both links initially vertical, and target (3, 0) relative to the chain root. Initial world-space reach sums to 2, so the shortcut straightens the chain horizontally and returns a tip at (4, 0). A symmetric bend with local headings ±acos(0.75) reaches (3, 0) exactly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pose-dependent world lengths treated as constant reach
- confidence: sure

## A straight three-link chain stalls on a reachable target at its last pivot
- where: packages/animator/src/rig/solveIk.ts:215 (solveIk)
- scenario: Start three unit links straight along +x and target (2, 0). At the last joint the target equals its pivot, so aim skips the turn. At the other joints both rays already point along +x, so all 32 sweeps leave the tip at (3, 0). Link headings 0, +π/3 and −π/3 reach the target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collinear CCD stall without a reseed
- confidence: sure

## Large finite skin weights can turn a point into NaN
- where: packages/animator/src/rig/skin.ts:74 (skinPath)
- scenario: Two joints with identity motions and weights of 1e308 both influence a point at (1, 0). The weight total and weighted x sum both overflow, producing NaN on division. The normalized blend of two identity motions should preserve (1, 0). jointShares also reports zero shares for the same weights, and setJointWeights loses the other joints' shares when its total overflows.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/weightEdits.ts
- size: design
- cause: sums can overflow before normalization
- confidence: sure

## Fractional point indices write stray properties into weight arrays
- where: packages/animator/src/rig/weightEdits.ts:23 (setJointWeights)
- scenario: With count 2, skin {a: [1, 0], b: [0, 1]}, and an edit of a at index 0.5, the bounds check passes. The helper writes a "0.5" property onto both returned arrays. Skin application only reads integer points, so the edit affects no point and leaves properties that disappear on JSON round-trip.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing integer check for point indices
- confidence: sure

## Canceling a stagger from its start event leaves its children running
- where: packages/animator/src/supervisor.ts:81 (supervisors)
- scenario: An animator watcher calls cancelKey('intro') on the start event for a stagger with that key. Registration emits the event synchronously before the composite installs its onCancel callback. The supervisor is removed, but the composite still calls the first factory and starts its child. The stagger's key is already inactive and can no longer cancel the child.
- evidence: read
- severity: medium
- fix: packages/animator/src/stagger.ts, packages/animator/src/engine/table.ts
- size: design
- cause: lifecycle callbacks installed after registration emits start
- confidence: sure

## Pausing a stagger from its start event leaves its immediate children unpaused
- where: packages/animator/src/supervisor.ts:92 (supervisors)
- scenario: An animator watcher calls pauseKey('intro') on the stagger's start event. The supervisor records the pause, but its rate callback has yet to be installed. The delay-zero tween starts at full speed and can finish while the stagger stays paused. Setting a different time scale in the same event is also lost for the children.
- evidence: read
- severity: medium
- fix: packages/animator/src/stagger.ts
- size: function
- cause: rate callback misses synchronous registration changes
- confidence: sure

## A throwing child cancel leaves later stagger children active
- where: packages/animator/src/stagger.ts:76 (handleSupervisorCancel)
- scenario: Start two target tweens in one stagger, then cancel it when the first child's target setter throws on the cancellation commit. The table removes both the first child and supervisor, but the exception exits the cancellation loop before it reaches the second tween. That tween continues and is no longer reachable through the stagger.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cancellation loop aborts on the first exception
- confidence: sure

## Sparse item arrays leave staggers active indefinitely
- where: packages/animator/src/stagger.ts:251 (runStagger)
- scenario: Pass an array of length 2 with only index 1 populated. map and forEach skip index 0, so only one child starts and completes. The composite initializes outstanding to 2 and counts down to 1, keeping isActive true forever.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: length-based completion count with hole-skipping iteration
- confidence: sure

## Nested staggers lose catch-up time for their first children and wait too long for later ones
- where: packages/animator/src/stagger.ts:258 (runStagger)
- scenario: An outer item due at 100 ms first runs in a frame at 150 ms and starts an inner stagger with delays of 0 and 100 ms. Registration starts the inner supervisor at virtual time 50 ms. The inner starting call resets the inherited 50 ms for the first child, and waitFrom(0) sleeps the full 100 ms from virtual time 50. The first child should start 50 ms in and the second should be due at outer time 200 ms, not 250 ms.
- evidence: read
- severity: medium
- fix: packages/animator/src/supervisor.ts, packages/animator/src/engine/core.ts, packages/animator/src/engine/animatorApi.ts
- size: design
- cause: inherited start offset omitted when starting and scheduling children
- confidence: sure

## Stagger can report completion before a child from another animator ends
- where: packages/animator/src/stagger.ts:273 (runStagger)
- scenario: Return a tween from a second animator in a one-item stagger factory. The original animator watches its own table for the child's numeric ID. If that ID is absent locally, the stagger immediately finishes and loses the ability to cancel the still-running tween. If the ID coincides with its own supervisor ID, it instead waits for its own removal to complete.
- evidence: read
- severity: medium
- fix: packages/animator/src/staggerTypes.ts, packages/animator/src/engine/completions.ts
- size: design
- cause: completion tracked by animator-local ID without checking ownership
- confidence: sure

## Callback-form staggers can accidentally animate a target item
- where: packages/animator/src/stagger.ts:305 (perItem)
- scenario: Use a list of numeric targets as the items for an onTick tween with from and to values of type {x: number}. The callback overload accepts it and describes an omitted target as callback mode, but perItem picks the numeric target and the target tween rejects the object values. With matching numeric values the same call unexpectedly commits a new value to each item.
- evidence: read
- severity: medium
- fix: packages/animator/src/staggerTypes.ts
- size: design
- cause: implicit target selection overlaps with the callback overload
- confidence: sure

## Table row moves round each contribution before the next move can add to it
- where: packages/animator/src/tableMoves.ts:99 (createTableMoves)
- scenario: On a Float32-backed table, a row committed at 16777216 has two concurrent move contributions of +1. Each addition separately rounds back to 16777216 in shown. The row's total is 16777218, which Float32 can represent and the target's scalar read can compute.
- evidence: read
- severity: low
- fix: packages/animator/src/targetTable.ts
- size: design
- cause: display buffer reused as a full-precision accumulator
- confidence: sure

## A stagger can start a delayed item after a same-frame pause
- where: packages/animator/src/stagger.ts:129 (fireDue)
- scenario: When a delayed item becomes due, the supervisor's tick queues its start for after the frame's ticks. A later tween's onTick pauses the stagger in that frame. The queued callback still drains the due item and runs its factory while paused. Even if the new child is immediately paused, its factory and any target commit have already run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deferred starts do not recheck pause state
- confidence: sure

## Skin lookup and normalization disagree about inherited joint entries
- where: packages/animator/src/rig/weightEdits.ts:81 (jointShares)
- scenario: With a skin made using Object.create({ forearm: [1] }), skinPath uses the inherited forearm weight and moves the point entirely with that joint. jointShares(skin, 'forearm', 1) includes that weight in the total but sees no own weight for the numerator, so the brush reads a share of zero and cannot erase it. dropSkinJoints also returns the original object for that joint.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/skin.ts, packages/animator/src/rig/skeletonEdits.ts
- size: function
- cause: inherited enumeration mixed with own-property lookup
- confidence: sure

## A zero-only skin entry requires a joint motion it never uses
- where: packages/animator/src/rig/skin.ts:66 (skinPath)
- scenario: A saved skin contains a zero-filled array for a joint no longer in the skeleton, or an empty array for an unassigned joint. Skinning throws before inspecting the weights, even though every point has zero weight from that entry and should be drawable with the remaining motions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing-motion check precedes positive-weight check
- confidence: sure

## A fractional IK sweep budget runs more sweeps than requested
- where: packages/animator/src/rig/solveIk.ts:215 (solveIk)
- scenario: Give a CCD solve that has yet to converge an iterations budget of 0.5, for example from an interpolated quality control. The finite nonnegative value passes checkOptions and the loop runs one sweep. The documented maximum is exceeded, and the resulting pose changes despite the budget allowing zero whole sweeps.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fractional budget accepted then rounded up by the loop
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

<!-- done: 16 findings, files read: 11 -->
