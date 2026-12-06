## An `onCancel` that cancels its own animation (by handle, by its key, or cancelAll) recurses without end
- where: packages/animator/src/engine/table.ts:158 (retire), also table.ts:251 (cancelAll)
- scenario: `animator.tween({ cancelKey: 'group', onCancel: () => animator.cancelKey('group'), … })`, or an `onCancel` that calls `handle.cancel()` / `animator.cancelAll()`. `retire(id)` reads `a` from `animations` and calls `a.onCancel()` before `remove(a)`, so the nested `retire(id)` (via `cancelByKey`'s copy of `under(key)`, which still holds `a`, or via the handle) finds `a` still on the table and calls `onCancel` again, and so on until the stack overflows. `cancelAll` has the same shape: `a` is still in `animations` while its `onCancel` runs, so a nested `cancelAll` or `cancelKey` re-enters `a.onCancel`. Expected: a second cancel of an animation already being canceled is a no-op. A tween passes the caller's `o.onCancel` straight through as the seed's `onCancel` (tweenAnimation.ts:50), and nothing in animatorApi.ts guards against it (`cancel: (handle) => handle.cancel()`, `cancelKey: (key) => table.cancelByKey(key)`).
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/table.ts
- size: function
- cause: no re-entry guard; the animation stays on the table while its onCancel runs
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
