## leaveHold skips absorbing `beside` when the commit's setter throws, leaving an offset on an unheld target
- where: packages/animator/src/engine/holds.ts:117 (leaveHold)
- scenario: a hold stands on a target and a stopped animation's top offset waits in `s.beside` (via `keep`). The hold is released with `commit` and the target's setter throws inside `absorb`. The inner `finally` still parts the hold and takes `s.held` to 0, but the exception propagates past the `if (s.held === 0) { setBeside(s, null); absorb(s, beside) }` block. The target is now unheld with `s.beside` still set. Nothing shows that offset any more (only holds stand in front of it). The next tween's `takeUp` adds it back in as a jump, and `refusal` blocks compositor handoff for the target ("a hold or a stopped animation still shows") until some animation's `commitOver` clears it. It should be cleared (or absorbed) on this path too, the way the hold itself is still taken off.
- evidence: read
- severity: low
- size: function
- cause: beside cleanup outside the finally
- confidence: likely

## openHold's leave skips reshowing the target when leaveHold throws
- where: packages/animator/src/engine/holds.ts:185 (openHold → leave)
- scenario: `release()` on a hold whose target's setter throws on commit (or a `beside` absorb that throws). `leaveHold` takes the hold out of the store, but it throws before `ctx.touch(state, true)`, so the target is never refolded or reshown. `gone` is already true, so a retry does nothing. The target keeps showing the held value until something else touches it, even though no hold stands on it. The touch belongs in a `finally`.
- evidence: read
- severity: low
- size: line
- cause: touch not in finally
- confidence: likely

## A rows hold whose rows have all been let go stays registered, and its layer stays in the store
- where: packages/animator/src/engine/holdRows.ts:35 (startHoldRows → letGo)
- scenario: `holdRows` on a table, and then every held row is removed or stopped through its target. Each row's `part` runs `letGo`, which empties `held`. The seed has no `target`, so `stop` does not retire it through `table.on(s)`. Nothing finishes the row when `held` becomes empty. The handle stays in `animator.live()` and keeps its `cancelKey`, and `store.drop(layer)` never runs, so the empty layer stays in the store's `layers` and every `frame()`/fold walks it. This lasts until the caller releases or cancels a hold that holds nothing. A hold on a single target (`startHold`) is retired when its target stops, so the two hold kinds answer this differently.
- evidence: read
- severity: low
- size: function
- cause: no finish when last row parts
- confidence: likely

## Files read
packages/animator/src/engine/handoff/start.ts
packages/animator/src/engine/handoff/takeBack.ts
packages/animator/src/engine/handoff/testing/fakeAnimate.ts
packages/animator/src/engine/holdAnimation.ts
packages/animator/src/engine/holdRows.ts
packages/animator/src/engine/holdStore.ts
packages/animator/src/engine/holds.ts

<!-- done: 3 findings, files read: 7 -->
