## An `onCancel` that starts an animation under its own cancel key recurses until the stack overflows
- where: packages/animator/src/engine/table.ts:158 (retire), also table.ts:245 (cancelAll)
- scenario: `animator.tween({ cancelKey: 'k', ..., onCancel: () => animator.tween({ cancelKey: 'k', ...returnToRest }) })`, then any third start under `'k'`. `register` → `claim` → `cancelByKey('k')` → `retire(a1)` runs `a1.onCancel()` while `a1` is still in `animations` and in the `byKey` index; that `onCancel` starts a tween under `'k'`, whose `register` → `cancelByKey('k')` finds `a1` again → `retire(a1)` → `a1.onCancel()` again → … until `RangeError: Maximum call stack size exceeded`. The same happens for a handle's `cancel()` called from that animation's own `onCancel`, and for `cancelAll` (`a.onCancel()` runs with `a` still on the table, so a restart under its key re-enters `retire(a)`). Should: an animation being retired is not retired again (mark it, or take it off the roster/key index before calling `onCancel`), so the replacement starts once and the original is canceled once.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/table.ts
- size: function
- cause: no re-entry guard; entry stays on the table during its own onCancel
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
