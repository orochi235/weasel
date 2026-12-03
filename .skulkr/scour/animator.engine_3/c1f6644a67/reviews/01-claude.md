## leaveHold skips taking up `beside` when the committing setter throws, leaving it set on a target no hold covers
- where: packages/animator/src/engine/holds.ts:134 (leaveHold)
- scenario: a target with a value waiting beside it (`s.beside` non-null) has its last hold released with commit, and its setter throws inside `absorb(s, settle(...))`. The inner `finally` parts the hold, drops `s.held` to 0 and clears `s.holds`, but the throw then skips the `if (s.held === 0) { setBeside(s, null); absorb(s, beside); }` block. `s.beside` (and the row's table copy through `setBeside`) stays set on a target nothing holds. The comment says a throwing setter "still takes the hold off the target", but the beside value is neither absorbed nor cleared, and the next `takeUp` absorbs it later, so the target jumps when an unrelated animation starts. The beside handling should run in the `finally` too, or at least clear `beside`.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/holds.ts
- size: function
- cause: cleanup outside the finally
- confidence: likely

## openHold's leave skips the re-show when leaveHold throws, unlike holdRows' leave, which re-shows in a finally
- where: packages/animator/src/engine/holds.ts:189 (openHold, leave)
- scenario: the hold is released with commit and the target's setter throws inside `leaveHold`. `leaveHold` still parts the layer, but `ctx.touch(state, true)` never runs, so the row is not refolded and no frame is asked for. The store's `delta`/`cover` for the row keep this hold's contribution when other holds remain on it, or the target keeps showing the held value until something else touches it. `startHoldRows`' `leave` handles the same throw with `try … finally { store.drop; rows.refill(); ctx.wake(); }`, so the two hold paths answer "re-show after a failed leave" in two different ways.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/holds.ts
- size: line
- cause: touch not in finally
- confidence: likely

## Files read
packages/animator/src/engine/handoff/start.ts
packages/animator/src/engine/handoff/takeBack.ts
packages/animator/src/engine/handoff/testing/fakeAnimate.ts
packages/animator/src/engine/holdAnimation.ts
packages/animator/src/engine/holdRows.ts
packages/animator/src/engine/holdStore.ts
packages/animator/src/engine/holds.ts

<!-- done: 2 findings, files read: 7 -->
