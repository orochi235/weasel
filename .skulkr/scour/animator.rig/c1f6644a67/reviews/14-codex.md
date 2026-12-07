## Stretchable IK chains can treat a reachable target as out of reach
- where: packages/animator/src/rig/solveIk.ts:184 (solveIk)
- scenario: Under a parent scaled (2, 1), start a two-link chain with both unit links pointing up, and target (3, 0) relative to the root pivot. The current links measure 2 units together, so the solver takes the straightening shortcut and ends at (4, 0). In parent space the goal is (1.5, 0), which the links can reach with a bend.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: reach bound uses segment lengths that change under anisotropic scale
- confidence: sure

## A straight three-link chain stalls on a reachable target directly ahead
- where: packages/animator/src/rig/solveIk.ts:216 (solveIk)
- scenario: Start with three unit links along +x and target (2.5, 0). This is within reach, but at every joint the effector and goal rays point along +x, so all 32 CCD sweeps apply zero rotation. The tip stays at (3, 0) instead of bending toward the target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no escape from collinear CCD stall
- confidence: sure

## Empty and all-zero skin weights can require a joint motion
- where: packages/animator/src/rig/skin.ts:65 (skinPath)
- scenario: Apply a saved skin containing `oldJoint: []` or `oldJoint: [0, 0, 0, 0]` after removing that joint. The rectangle has no points influenced by that entry, yet the function throws before checking its weights. A joint with no effective weights should leave the points alone.
- evidence: read
- severity: low
- fix:
- size: line
- cause: motion lookup precedes effective-weight check
- confidence: sure

## Editing a skin at a fractional point index silently drops the edit
- where: packages/animator/src/rig/weightEdits.ts:23 (setJointWeights)
- scenario: With a joint already weighing point zero, pass 1.5 as the index by dividing an odd coordinate-buffer offset by two. The returned weight array still has its ordinary points, but acquires an enumerable "1.5" property whose value is ignored by rendering and lost on JSON serialization. Invalid indexes should be rejected or leave the arrays unchanged.
- evidence: read
- severity: low
- fix:
- size: line
- cause: bounds check omits integrality
- confidence: sure

## A distant bind origin can collapse detail in a deformed path
- where: packages/animator/src/rig/skin.ts:85 (skinPath)
- scenario: Skin two points at x = 10,000,000 and x = 10,000,000.25, stored relative to origin x = 10,000,000. A joint translates both by -10,000,000. Keeping the bind origin makes both resulting offsets round to -10,000,000 in Float32, collapsing the points that should land at 0 and 0.25.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bind origin retained after points move far from it
- confidence: sure

## The IK straightening shortcut ignores better poses when a joint is locked
- where: packages/animator/src/rig/solveIk.ts:184 (solveIk)
- scenario: With two unit links, lock the elbow delta at pi/2 and target (3, 0). The shortcut aims the first link along +x, gets clamped at the elbow and returns a tip at (1, 1). Rotating the root by -pi/4 would aim the folded chain's tip at the target and leave a smaller residual.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional shortcut return after a limited turn
- confidence: sure

## Canceling a stagger can leave later children running
- where: packages/animator/src/stagger.ts:76 (handleSupervisorCancel)
- scenario: Cancel a stagger with two running target tweens when the first target's setter throws as cancellation commits its value. The engine retires the first child and rethrows. The composite has already discarded its child list, so the second child keeps animating and another composite cancel cannot reach it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child teardown aborts on first exception
- confidence: sure

## Nested staggers restart their delay schedule after a late frame
- where: packages/animator/src/stagger.ts:258 (runStagger)
- scenario: An outer stagger item due at 100 ms first runs at 180 ms and starts an inner stagger with delays 0 and 50 ms. The inner supervisor registers 80 ms ahead, but the immediate child starts at zero and the pending child is put to sleep for 50 more ms by waitFrom(0). Both inner items were already due and should start 80 and 30 ms into their animations respectively.
- evidence: read
- severity: medium
- fix: packages/animator/src/supervisor.ts, packages/animator/src/engine/animatorApi.ts, packages/animator/src/engine/core.ts
- size: function
- cause: inherited start offset omitted from child startup and initial sleep
- confidence: sure

## Pausing in a stagger factory does not stop the rest of the due batch
- where: packages/animator/src/stagger.ts:136 (fireDue)
- scenario: A frame reaches two delayed items and the first factory pauses the stagger before returning its child. The second factory still runs and can commit a target or perform other effects before its handle gets paused. The second item was still waiting when the composite was paused and should start after resume.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: all due entries removed up front and only cancellation checked between starts
- confidence: sure

## Holes in a stagger's item array keep its handle active forever
- where: packages/animator/src/stagger.ts:251 (runStagger)
- scenario: Stagger a sparse array of length three with items at indexes 0 and 2, as can result from deleting an array entry. Both children finish, but outstanding still counts the hole because forEach skipped it. The supervisor sleeps indefinitely and continues to answer active under its cancel key.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: completion count uses array length while startup skips holes
- confidence: sure

## Canceling a stagger from its start event can leave its children active
- where: packages/animator/src/supervisor.ts:81 (supervisors)
- scenario: An animator event subscriber cancels a stagger by its key as soon as it receives the stagger's start event. Registration emits that event synchronously before CompositeHandle installs its cancellation callback, so the supervisor retires without notifying the composite. The immediate child still starts, and canceling the returned handle cannot reach it because its supervisor is already gone.
- evidence: read
- severity: medium
- fix: packages/animator/src/stagger.ts, packages/animator/src/engine/table.ts
- size: design
- cause: externally visible registration precedes lifecycle callback installation
- confidence: sure

## The implicit target overload accepts one value shape for a mixed target array
- where: packages/animator/src/staggerTypes.ts:90 (StaggerItemTweenOptions and StaggerItemSpringOptions)
- scenario: Given an array typed as Target<number> | Target<number[]> per item, an implicit-target stagger with a numeric to and numeric from satisfies the number branch of the distributed options. The builder also passes those numbers to the array targets, which can throw when a delayed item starts. The options must account for every target the run will visit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: implicit-target options distribute over item union and allow a single branch
- confidence: sure

## Float32 shown rows round each concurrent move before summing the next
- where: packages/animator/src/tableMoves.ts:99 (createTableMoves.add)
- scenario: A Float32 table row has committed value 100,000,008 and two live moves each contributing about -3 on a frame. Each write rounds back to 100,000,008 separately. The target read sums in double precision to about 100,000,002, which converts to 100,000,000 when rounded once to Float32.
- evidence: read
- severity: low
- fix: packages/animator/src/targetTable.ts
- size: function
- cause: output buffer used as the per-move accumulator
- confidence: sure

## A stagger can finish while a child from another animator is still running
- where: packages/animator/src/stagger.ts:273 (runStagger)
- scenario: A stagger's factory returns a tween from another Animator, which satisfies the public factory type. The stagger watches that tween's numeric ID on its own Animator. If the ID is absent there, the completion callback fires immediately and the stagger drops the live child. It should either track that child's actual completion or reject the foreign handle.
- evidence: read
- severity: medium
- fix: packages/animator/src/staggerTypes.ts, packages/animator/src/engine/animatorApi.ts
- size: design
- cause: completion watches use animator-local IDs without checking handle ownership
- confidence: sure

## Skin helpers disagree about inherited joint weights
- where: packages/animator/src/rig/weightEdits.ts:84 (jointShares)
- scenario: Pass a skin created with Object.create({ elbow: [1] }) to reuse defaults. skinPath gives the point entirely to the elbow, but jointShares reports zero because its numerator uses an own-key lookup while its denominator enumerates inherited keys. dropSkinJoints also leaves an inherited-only elbow in place, so the pose and weight editor disagree about whether the joint participates.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/skin.ts, packages/animator/src/rig/skeletonEdits.ts
- size: function
- cause: own-key lookups mixed with prototype-enumerating loops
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

<!-- done: 15 findings, files read: 11 -->
