## Removing a row can leave a new animation running on its dead target
- where: packages/animator/src/targetTable.ts:291 (remove)
- scenario: Start a tween on a row and subscribe to animator lifecycle events. When its cancel event arrives, start a replacement tween on the same row. Calling table.remove(row) delivers that event inside stop(), while the row and its target are still valid. The outer remove then invalidates the replacement's target and frees its index, although removal promises to stop whatever is moving the row. The replacement can retain voices tagged with an index now reused by another row.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: row stays open to new animations during removal callbacks
- confidence: sure

## Reentrant removal puts the same row on the free list twice
- where: packages/animator/src/targetTable.ts:291 (remove)
- scenario: A lifecycle cancel listener removes the same row whose removal canceled a tween. The inner remove sees a row still in use and frees it. The outer remove continues and frees it again. A table with one row then has size -1 and the next two adds can return the same index.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: removal does not claim the row before invoking cancellation callbacks
- confidence: sure

## Filling a target table can erase another animator's motion on a held row
- where: packages/animator/src/targetTable.ts:241 (fillRows)
- scenario: Animator A tweens row 0. Animator B holds row 1 at half weight and tweens row 1 at the same time. Ownership is checked per target, so both calls succeed. Once B has settled its marks, run A's frame. The pass rewrites row 1 from the shared hold store, but its column lookup only sees A's voices. The table's shown row then omits B's uncovered motion, which row 1's target still reads correctly.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: global hold store combined with one animator's lane columns
- confidence: sure

## A target table retains its last animator after all rows stop
- where: packages/animator/src/targetTable.ts:241 (fillRows)
- scenario: Keep a particle table across component remounts, animate a row with the component's animator, then unmount it. The final fill assigns last to the animator's column lookup. The table keeps that closure and its codec reachable even after the animator's last row detaches, until a different animator fills the table or the table is collected.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/offsets.ts
- size: design
- cause: cached column lookup has no detach path
- confidence: sure

## A tween options variable can carry an ignored onCancel into a target tween
- where: packages/animator/src/types.ts:179 (Animator.tween)
- scenario: A helper builds an options variable with target, to, ms, and onCancel to free a resource. Passing the variable to animator.tween typechecks structurally against TargetTweenOptions. Target cancellation only runs the internal offset cleanup, so the callback never runs. The target variant should either support the callback or reject it in typed options variables.
- evidence: read
- severity: medium
- fix: packages/animator/src/targetTypes.ts
- size: design
- cause: target variant leaves unsupported callback unconstrained
- confidence: sure

## Committing a trim target can throw after a subscriber clears it
- where: packages/animator/src/trimRegistry.ts:107 (target setter)
- scenario: Subscribe to trim changes and clear the node's override when its end reaches 1, to restore the authored stroke after a draw-on. Call target.commit(1) on a resting end target. The setter emits synchronously and the listener releases the target. When the setter returns, Target.commit tries to read the released target for show and throws, although the value was committed and the listener successfully cleared it.
- evidence: read
- severity: low
- fix: packages/animator/src/target.ts
- size: function
- cause: subscriber notification precedes the commit's final read
- confidence: sure

## Files read

packages/animator/src/target.ts
packages/animator/src/targetTable.ts
packages/animator/src/targetTypes.ts
packages/animator/src/teardown.ts
packages/animator/src/trimRegistry.ts
packages/animator/src/types.ts
packages/animator/src/useAnimator.ts
packages/animator/src/useAnimatorOptions.ts

<!-- done: 6 findings, files read: 8 -->
