# animator.engine_5 findings

## cancelAll runs onCancel twice and reports a second `cancel` for an animation a later onCancel cancels
- where: packages/animator/src/engine/table.ts:248 (createTable → cancelAll)
- scenario: two animations A then B on the table; B's `onCancel` (a tween's user `o.onCancel`, or a supervisor/stagger) calls A's handle `cancel()`. `cancelAll` has already visited A (called `A.onCancel`, `codec.stop(A.id)`, pushed A to `retired`) but A is still in `animations` because `roster.clear()` runs only after the loop. So `retire(A.id)` finds A: it calls `A.onCancel` a second time, fires its completion, and emits a `cancel` event for it. After the loop, `cancelAll` emits `cancel` for every entry of `retired` that isn't `ended`, so A gets a second `cancel` event (and a second completion fire). The comment covers only the opposite order ("one an earlier `onCancel` retired is not canceled twice"). The fix: take each visited animation off the table before or as its `onCancel` runs, e.g. `remove(a)` per visit, or have `retire` skip ids already in `retired`.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/table.ts
- size: function
- cause: visited animations stay on the table until the loop ends
- confidence: likely

## Files read
packages/animator/src/engine/rewinds.ts
packages/animator/src/engine/roster.ts
packages/animator/src/engine/schedule.ts
packages/animator/src/engine/springVoices.ts
packages/animator/src/engine/table.ts
packages/animator/src/engine/tweenAnimation.ts
packages/animator/src/engine/wakes.ts

<!-- done: 1 findings, files read: 7 -->
