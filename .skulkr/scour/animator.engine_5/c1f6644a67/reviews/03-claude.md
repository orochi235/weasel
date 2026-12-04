# animator.engine_5 findings

## Canceling an animation from inside its own `onCancel` recurses without end
- where: packages/animator/src/engine/table.ts:156 (createTable / retire)
- scenario: `retire` runs `a.onCancel` while `a` is still in `animations`, and only takes it off the table afterward. A tween's `onCancel` is the caller's `o.onCancel` itself (tweenAnimation.ts:49). So an `onCancel` that cancels its own handle, directly or through a group, re-enters `retire(id)`. That call finds `a` still on the table and runs `onCancel` again, and so on until the stack overflows. Examples: `onCancel: () => group.forEach(h => h.cancel())` where the group includes this handle, `onCancel: () => animator.cancelKey(key)` on a keyed tween (`cancelByKey` copies a set that still holds `a`), or a timeline track's `onCancel` that cancels the timeline while the timeline is canceling that track. Expected: a second cancel of an animation already being retired does nothing. Actual: `RangeError: Maximum call stack size exceeded`. The same re-entry inside `cancelAll` (table.ts:249) runs the user's `onCancel` twice and fires that id's completion and `cancel` event twice, because `retire` handles it and then `cancelAll` reports it again from `retired`.
- evidence: read (traced handleOf.cancel → retire → attempt(onCancel) → handle.cancel → retire with `animations.get(id)` still answering `a`)
- severity: medium
- fix: packages/animator/src/engine/table.ts
- size: function
- cause: animation stays on the table while its onCancel runs; no retiring guard
- confidence: sure

## A cancel from an `end` listener during `finish` removes the animation twice and corrupts the schedule's counters
- where: packages/animator/src/engine/table.ts:234 (createTable / finish); packages/animator/src/engine/schedule.ts:122 (remove)
- scenario: `finish(id)` calls `reportEnd(id)`, which emits `end` to hub listeners while `a` is still on the table. This happens for a hold's `release`, a spring's landing, and a handoff run's end, which all reach `finish` without an earlier `reportEnd`. If a listener cancels that animation's handle, `retire` runs `onCancel` on an animation that just ended, removes it, and fires its completion. `finish` then calls `remove(a)` and `fireCompletion(id)` again. `schedule.remove` is not idempotent. The second call finds `a` outside `every`, so it decrements `waiting`, and decrements `awake` again if `a` is not idle. With other animations still running, `awake` can then read 0 while one is still awake, the frame loop stops asking for frames, and that animation freezes. `waiting` drifts below the truth. Expected: once retired, `finish` does nothing more. The same double remove happens after any re-entrant `retire` (finding above) whose `onCancel` is guarded against recursing.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/table.ts, packages/animator/src/engine/roster.ts
- size: function
- cause: finish/retire don't recheck table membership after calling out; roster.remove not idempotent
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
