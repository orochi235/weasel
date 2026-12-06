## `retire` runs `onCancel` while the animation is still on the table, so an `onCancel` that reaches its own id again recurses or removes it twice
- where: packages/animator/src/engine/table.ts:158 (retire), also packages/animator/src/engine/table.ts:248 (cancelAll)
- scenario: `animator.tween({ ms: 100, cancelKey: 'k', onCancel: () => animator.tween({ ms: 100, cancelKey: 'k', … }) })` (a "snap back on interrupt" written in the obvious way), then a second tween on `'k'`. `register` → `claim` → `cancelByKey('k')` → `retire(a)` → `a.onCancel` starts a new tween on `'k'` → `cancelByKey('k')` still finds `a` in `roster.under('k')` (it is removed only after `onCancel` returns) → `retire(a)` again → `a.onCancel` again → unbounded recursion and a stack overflow. The same happens when `onCancel` calls its own handle's `cancel()` or `animator.cancelAll()` (`cancelAll` iterates the live map, where `a` still is). If the user guards the re-entry with a flag, the inner `retire` completes and the outer one then calls `remove(a)` a second time: `schedule.remove` is not idempotent, so `awake` drops by 2 (with another animation running, `awake` reads false and the frame loop can sleep) or, if `a` was waiting, `waiting` drops by 1 more; `fireCompletion` runs twice and both `interrupt` and `cancel` are emitted for one animation. It should take `a` off the table (or mark it leaving) before calling `onCancel`, so a re-entrant lookup no longer finds it.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/table.ts, packages/animator/src/engine/schedule.ts
- size: function
- cause: onCancel called before removal; schedule.remove not idempotent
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
