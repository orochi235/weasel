## A tween's `onCancel` runs after its `onDone` when `onDone` starts the next tween under the same cancelKey (or cancels it)
- where: packages/animator/src/engine/table.ts:161 (retire), packages/animator/src/engine/table.ts:251 (cancelAll)
- scenario: `animate.tween({ cancelKey: 'k', onDone: () => animate.tween({ cancelKey: 'k', … }), onCancel })`. On the last tick, tweenAnimation.ts:75-77 calls `ctx.reportEnd(id)` then `o.onDone()` while the tween is still on the table (it leaves only when `tick` returns true). The chained start runs `register` → `claim` → `cancelByKey('k')` → `retire(id)` on the ending tween, which calls `a.onCancel?.()` with no check of `a.ended`. The user's `onCancel` fires after `onDone` already did. The same happens if `onDone` calls `handle.cancel()` or `cancelAll()` (cancelAll's comment notes the ended one "was not canceled", yet still calls its `onCancel`). `TweenOptions.onCancel` is documented as running "in place of `onDone`", so only one of them should run. Physics, hold and offset tweens escape only because their `onCancel` is a guarded `leave`; a tween hands the caller's callback through unguarded (tweenAnimation.ts:50).
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/table.ts (skip `onCancel` for an animation with `ended` set, in retire and cancelAll), or packages/animator/src/engine/tweenAnimation.ts (guard the user's onCancel once onDone has run)
- size: line
- cause: onCancel called on an animation already reported ended
- confidence: sure

## `retire` recurses without end when an animation's `onCancel` starts an animation under its own cancelKey or cancels itself
- where: packages/animator/src/engine/table.ts:157-176 (retire), packages/animator/src/engine/table.ts:178-181 (cancelByKey)
- scenario: a tween with `cancelKey: 'k'` and `onCancel: () => animate.tween({ cancelKey: 'k', from: current, to: 0, … })`, which is the ordinary "on cancel, ease back to rest" pattern. A later start under 'k' (or `cancel()`) calls `retire(A)`. `retire` runs `A.onCancel` before `remove(A)`, so A is still under 'k'. The new tween's `register` → `claim` → `cancelByKey('k')` finds A again → `retire(A)` → `A.onCancel` again → another tween → … and the stack overflows. An `onCancel` that calls its own `handle.cancel()`, or `animator.cancelAll()`, loops the same way: in retire, A is still in `animations`; in cancelAll, A is still in the map the live iterator walks. The table has no "retiring" mark to make the nested call a no-op.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/table.ts
- size: function
- cause: animation stays on the table while its onCancel runs, with no reentry guard
- confidence: sure

## Files read
packages/animator/src/engine/rewinds.ts
packages/animator/src/engine/roster.ts
packages/animator/src/engine/schedule.ts
packages/animator/src/engine/springVoices.ts
packages/animator/src/engine/table.ts
packages/animator/src/engine/tweenAnimation.ts
packages/animator/src/engine/wakes.ts

<!-- done: 2 findings, files read: 7 -->
