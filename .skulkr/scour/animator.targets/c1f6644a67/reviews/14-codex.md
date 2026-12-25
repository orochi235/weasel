## A frame from one animator can overwrite another animator's held row
- where: packages/animator/src/targetTable.ts:122 (pass)
- scenario: Run a tween and a half-weight hold together on row 0 with animator A. Move row 1 with animator B. After A has shown row 0 and cleared its mark, let B run a frame. B's pass writes all held rows from the shared store using only B's voice columns, so row 0 loses A's remaining tween offset in table.shown while its target still reads the offset.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsets.ts
- size: design
- cause: shared hold rows combined with animator-local voice columns
- confidence: sure

## Removing a row twice through its commit callback duplicates the free index
- where: packages/animator/src/targetTable.ts:291 (TargetTable.remove)
- scenario: Animate a row and configure the table's set callback to remove it once when cancellation commits its current value. Calling remove on that row runs stop before marking the row removed, so the nested remove also gives back the index. The next two adds can return the same index and overwrite each other. A removal in progress should free its index only once.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: row remains eligible for removal during cancellation callbacks
- confidence: sure

## The interpolator factory promises a unit interval that overshooting easing exceeds
- where: packages/animator/src/types.ts:26 (InterpolatorFactory)
- scenario: Give a tween an overshooting easing and an interpolator factory that uses its input to index a lookup table sampled over [0, 1], as the factory's contract allows. The tween gives the factory the eased blend directly, so it can index beyond the table. The contract should describe the eased input range.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documented range describes the playhead instead of the eased value
- confidence: sure

## Clearing trim overrides can retain targets created by its own notifications
- where: packages/animator/src/trimRegistry.ts:59 (TrimOverrideRegistry.clearAll)
- scenario: Paint a resting trim edge and subscribe a listener that synchronizes a different node's edge through target().commit() when the painted edge disappears. clearAll snapshots the slots and emits during release, so the new slot is outside that snapshot and remains painted after clearAll returns. A bulk clear needs to clear the old state before notifying observers.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-edge notification during bulk mutation
- confidence: sure

## An animation started by a cancel lifecycle listener survives unmount
- where: packages/animator/src/useAnimator.ts:113 (unmount cleanup)
- scenario: Subscribe with animator.watch and, once, start a spring on a cancel event, as when replacing an interrupted motion. Unmount with an animation running. Unlike onCancel callbacks, watch cancel notifications run after cancelEvery clears its live map and halts the loop. The spring registers after that clear, and the unmount cleanup returns with it still active and the React frame loop gone.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/core.ts, packages/animator/src/engine/table.ts
- size: design
- cause: registration remains open during terminal teardown notifications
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
<!-- done: 5 findings, files read: 8 -->
