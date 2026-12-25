## Removing the same row from its commit callback frees its index twice
- where: packages/animator/src/targetTable.ts:291 (createTargetTable, remove)
- scenario: Configure the table's set callback to remove a row when its committed value reaches a deletion condition. If the caller removes a moving row whose cancellation commits such a value, stop calls set while the index is still live. The nested remove can free the row before the outer remove resumes and frees it again. The next two adds can take the same index, and size is wrong.
- evidence: read
- severity: medium
- fix: packages/animator/src/targetTable.ts
- size: function
- cause: row removal invokes caller code before guarding the removal
- confidence: sure

## Float32 table rows can show a different value when read between frames
- where: packages/animator/src/targetTable.ts:225 (createTargetTable, flush)
- scenario: Use a Float32 table for world coordinates and start a tween on a marked row with a large destination and a much smaller starting coordinate. With committed x = 100000001 and remaining x travel = -100000000, the target reads 1. The marked-row flush writes the committed value and offsets to Float32 in stages, rounding the committed x to 100000000 and showing 0. The column pass uses double precision until it writes the final value.
- evidence: read
- severity: low
- fix: packages/animator/src/targetTable.ts
- size: function
- cause: marked-row reads bypass the double-precision work buffer
- confidence: sure

## Target tween options can accept an onCancel callback that never runs
- where: packages/animator/src/types.ts:179 (Animator.tween)
- scenario: A helper returns a typed TweenOptions<number> with an onCancel callback that releases caller-owned state. Pass { ...options, target } to tween to reuse it on a target. The spread passes the union's structural check, and the target branch silently ignores onCancel when canceled. The target variant should reject the unsupported callback or honor it.
- evidence: read
- severity: medium
- fix: packages/animator/src/targetTypes.ts
- size: design
- cause: target tween variant does not exclude the unsupported callback
- confidence: sure

## Clearing a resting trim override from its subscriber makes the commit throw
- where: packages/animator/src/trimRegistry.ts:98 (TrimOverrideRegistry.target)
- scenario: Subscribe to trim changes and release a node's end override when it reaches 1 so the authored stroke can take over. A direct target.commit(1) on the resting target calls the subscriber synchronously from set. Release invalidates the target, then the outer commit tries to read that invalidated target for show and throws after the update and release both took effect.
- evidence: read
- severity: medium
- fix: packages/animator/src/target.ts
- size: function
- cause: trim commit notifies subscribers before its final target read
- confidence: sure

## A table can claim Float32 storage while allocating Float64 storage
- where: packages/animator/src/targetTable.ts:204 (createTargetTable)
- scenario: A painter creates createTargetTable<Float32Array>({ axes: 2 }) expecting the returned shown buffer to contain Float32 data. The constructor option is optional even with the explicit Float32 type, so shown is actually Float64. Uploading the buffer and reading it as two float32 coordinates per vertex yields wrong geometry.
- evidence: read
- severity: low
- fix: packages/animator/src/targetTable.ts
- size: design
- cause: typed storage selection is independent of the constructor option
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
