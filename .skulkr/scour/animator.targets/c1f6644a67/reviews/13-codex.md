## A row commit callback can free the same row twice
- where: packages/animator/src/targetTable.ts:291 (remove)
- scenario: A table's set callback removes a row when a canceled animation commits its final value. Removing that animated row externally calls stop, which calls set before the outer remove frees the row. The callback's remove passes the same index check and frees the row, and the outer remove frees it again. The next two adds can return the same row and overwrite one another.
- evidence: read
- severity: medium
- fix: packages/animator/src/targetTable.ts
- size: function
- cause: removal remains reentrant during stop
- confidence: likely

## One animator's table pass can overwrite the displayed motion of another animator's row
- where: packages/animator/src/targetTable.ts:122 (pass)
- scenario: Animator A moves row A. Animator B gives row B a partial hold and a tween, then advances until its tween has a nonzero visible offset. When A runs next, pass rebuilds every held row from the shared hold store, but receives voice columns only from A. It overwrites row B with its committed value plus hold delta, dropping B's tween offset until B runs again. Reading table.shown can disagree with table.target(rowB).read().
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsets.ts
- size: design
- cause: shared held-row pass uses animator-local voice columns
- confidence: sure

## A Float32 table type can be requested while the constructor creates a Float64 buffer
- where: packages/animator/src/targetTable.ts:204 (createTargetTable)
- scenario: Call createTargetTable<Float32Array>({axes: 2}). The optional shown constructor can be omitted, so the call typechecks and shown is typed as Float32Array, but the buffer uses 8 bytes per element. An uploader using the declared float32 layout reads the wrong coordinates and stride.
- evidence: read
- severity: low
- fix: packages/animator/src/targetTable.ts
- size: design
- cause: optional constructor combined with caller-selected array type
- confidence: sure

## A trim subscriber can invalidate a target during its own commit
- where: packages/animator/src/target.ts:274 (createTarget.commit)
- scenario: Subscribe to trim changes and clear the override when its end reaches 1. Commit 1 directly on the idle end target. The setter synchronously notifies the subscriber, which releases the idle target. Commit then calls readTarget to show the change and throws because the target it just updated is now released.
- evidence: read
- severity: low
- fix: packages/animator/src/trimRegistry.ts
- size: function
- cause: setter publishes before the commit's final read
- confidence: sure

## Unmount can leave a replacement animation started by a cancel watcher
- where: packages/animator/src/useAnimator.ts:114 (useAnimator cleanup)
- scenario: A watcher starts a fallback tween when an active tween is canceled. Unmount while that watcher is subscribed. cancelAll clears the roster and then emits cancel events, allowing the watcher to register a new tween after the clear. The hook only marks itself unmounted for the tick tripwire and never closes registration, so the replacement survives teardown and can leave its target active or its destination committed.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/core.ts, packages/animator/src/engine/animatorApi.ts
- size: design
- cause: unmount uses reusable cancellation with registration still open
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
