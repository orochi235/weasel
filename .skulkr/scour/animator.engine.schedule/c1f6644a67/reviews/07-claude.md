## cancelAll runs an animation's onCancel twice, and reports its cancel twice, when a later onCancel cancels it
- where: packages/animator/src/engine/table.ts:243 (createTable → cancelAll)
- scenario: animations A then B are on the table; B's `onCancel` calls A's handle `cancel()` (linked animations that cancel each other). `cancelAll` visits A first: pushes it to `retired`, runs `A.onCancel`, stops its voice, but leaves it in `animations` until `roster.clear()`. Then B's `onCancel` calls `retire(A.id)`, which still finds A, so it runs `A.onCancel` a second time, removes it, fires its completion and emits `cancel` for it. After the loop, `cancelAll` fires A's completion again and emits a second `cancel` event for A (`a.ended` is false). What should happen: each animation's `onCancel` runs once and one `cancel` event goes out, which the comment ("one an earlier `onCancel` retired is not canceled twice") claims for the forward case only.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/table.ts
- size: function
- cause: visited animations stay on the table while later onCancels run
- confidence: sure

## A tween with ms Infinity started while the animator plays backward starts its clock at Infinity and never moves
- where: packages/animator/src/engine/tweenAnimation.ts:50 (startTween, `startAt`)
- scenario: while the animator's direction is -1 (`ctx.atEnd()` true), call `tween({ ms: Infinity, ... })`. `startAt` is `Math.max(Infinity, 0)` = Infinity, so `clockOf` is `Infinity + (elapsed − anchor)·rate` = Infinity on every frame. Each tick gets `nowMs` Infinity, `t = Math.min(1, Infinity/Infinity)` = NaN, so it never reaches its start, never ends and never progresses. The voice is also cued with `atEnd` for a voice of infinite length. `AnimationContext.atEnd` says "one with no end starts at its start all the same", and the tween doesn't do that for `ms: Infinity`, which `checkTweenMs` allows on purpose ("Infinity never does").
- evidence: read
- severity: low
- fix: packages/animator/src/engine/tweenAnimation.ts
- size: line
- cause: atEnd not gated on a finite ms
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
