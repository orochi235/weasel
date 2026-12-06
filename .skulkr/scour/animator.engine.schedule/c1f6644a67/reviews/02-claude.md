## `retire` runs `onCancel` while the animation is still on the table, so an `onCancel` that cancels it again (directly or through its key) recurses
- where: packages/animator/src/engine/table.ts:162 (retire)
- scenario: `retire` looks `a` up, calls `a.onCancel()`, and only afterward calls `remove(a)`. During `onCancel`, `animations.get(id)` and `roster.under(key)` still return `a`. (1) Ordinary pattern: tween A `{ cancelKey: 'k', onCancel: () => animator.tween({ cancelKey: 'k', … }) }` ("snap back when interrupted"). Starting B on `'k'` → retire(A, B) → A.onCancel → register C → claim → cancelByKey('k') → under('k') still holds A → retire(A, C) → A.onCancel again → register D → … unbounded recursion until a stack overflow. (2) `const h = animator.tween({ …, onCancel: () => h.cancel() })`, a cleanup that calls cancel itself: same infinite recursion. At each level the RangeError is caught by `attempt`, that level runs `codec.stop`, `remove(a)`, `fireCompletion(id)` and emits `cancel`, then rethrows to the next level. So `remove(a)` runs once per stack frame: `schedule.remove` decrements `awake` (and, since `every.delete` fails after the first, `waiting`) thousands of times, completion watchers fire repeatedly, and `cancel` is emitted repeatedly. (3) Even an `onCancel` guarded to re-enter only once (`if (done) return; done = true; h.cancel()`) leaves the inner retire to finish the job, and the outer one then calls `remove(a)` a second time, driving `awake`/`waiting` below their true counts (with `awake` ≤ 0 the frame loop is told nothing changes while animations run), and fires completion and `cancel` twice. Expected: a retire in progress is not re-entered for the same animation; it is taken off the table (or marked retiring) before `onCancel` runs, and its reports happen once.
- evidence: read (table.ts retire/cancelByKey/register/claim; animatorApi.ts:131 passes straight through to startTween → register; tweenAnimation.ts:50 hands `o.onCancel` to the seed unwrapped; schedule.ts:122 `remove` is not idempotent)
- severity: high
- fix: packages/animator/src/engine/table.ts, packages/animator/src/engine/schedule.ts
- size: function
- cause: animation stays on table during its own onCancel; schedule.remove not idempotent
- confidence: likely

## `cancelAll` calls each `onCancel` with every animation still on the table, so an `onCancel` that cancels its own animation recurses through `retire`
- where: packages/animator/src/engine/table.ts:249 (cancelAll)
- scenario: `animator.cancelAll()` with a tween whose `onCancel` calls its own `h.cancel()` (or `animator.cancelKey` on its own key). cancelAll calls `a.onCancel()` while `a` is still in `animations` (the roster is cleared only after the loop), so `retire(a.id)` finds it and calls `a.onCancel()` again. That recurses as in the finding above: a stack overflow, with `remove(a)`, `fireCompletion` and a `cancel` event run once per frame on the way out. With a once-guarded `onCancel`, the inner `retire` removes `a`, fires its completion and emits `cancel`; cancelAll has already pushed `a` to `retired`, so it fires the completion again and emits a second `cancel` (`a.ended` is false). Expected: one cancel report and one completion per animation.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/table.ts
- size: function
- cause: animation stays on table during its own onCancel
- confidence: likely

## Files read
packages/animator/src/engine/rewinds.ts
packages/animator/src/engine/roster.ts
packages/animator/src/engine/schedule.ts
packages/animator/src/engine/springVoices.ts
packages/animator/src/engine/table.ts
packages/animator/src/engine/tweenAnimation.ts
packages/animator/src/engine/wakes.ts

<!-- done: 2 findings, files read: 7 -->
