## `retire` runs `onCancel` while the animation is still on the table, so two animations whose cancels cancel each other recurse until the stack overflows
- where: packages/animator/src/engine/table.ts:173 (createTable → retire)
- scenario: tweens A and B are linked by the caller: `A.onCancel = () => hB.cancel()`, `B.onCancel = () => hA.cancel()`. `hA.cancel()` → `retire(A)` → A's `onCancel` → `retire(B)` → B's `onCancel` → `retire(A)`. A is still in `animations`, because `remove(a)` comes after `onCancel`, so A's `onCancel` runs again, and so on until a RangeError. The same happens for an `onCancel` that cancels its own handle, or that calls `cancelByKey` on its own key. Each animation's `onCancel` should run once: either take it off the table, or mark it as retiring, before calling `onCancel`. Internal callers protect themselves with their own flag (handoff/run.ts's `canceling`). A caller's `onCancel` has no such protection.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/table.ts
- size: function
- cause: no reentrancy guard before onCancel
- confidence: sure

## `cancelAll` leaves each canceled animation on the table while later `onCancel`s run, so one that cancels an earlier one runs its `onCancel` twice and reports its cancel twice
- where: packages/animator/src/engine/table.ts:240 (createTable → cancelAll)
- scenario: animations A then B are running, and `B.onCancel` cancels A (a sibling link, e.g. `() => hA.cancel()`). `cancelAll` visits A: it runs A's `onCancel` and stops A's voice, but leaves A in `animations`. It then visits B, whose `onCancel` calls `retire(A)`. That finds A still on the table, so it runs A's `onCancel` a second time, removes A, fires A's completion and emits `cancel` for A. Later, cancelAll's own loop over `retired` fires A's completion again and emits a second `cancel` event for A, because `ended` is still false. The same double report happens when an `onCancel` starts an animation whose `cancelKey` claims an A already visited. Each animation should be canceled once, with one event and one completion.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/table.ts
- size: function
- cause: visited animations not marked or removed during cancelAll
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
