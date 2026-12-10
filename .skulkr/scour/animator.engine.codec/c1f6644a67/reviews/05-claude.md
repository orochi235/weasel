# animator.engine_1 findings

## `isActive` answers true for an animation that has already ended, so an `onDone` asking whether its key is still busy sees itself
- where: packages/animator/src/engine/animatorApi.ts:149 (createAnimatorApi, `isActive`)
- scenario: `animator.tween({ cancelKey: 'k', …, onDone: () => { if (!animator.isActive('k')) startNext(); } })`. `table.reportEnd` marks the row `ended` and `onDone` runs while the row is still on the table (it stays "until the frame's ticks are done", context.ts:25, frame.ts:100). `isActive('k')` iterates `table.under('k')` and `isActive()` checks `animations.size`, neither skipping `ended` rows, so both return true and `startNext` never runs. Should answer false for a row whose end is reported. `live()` (liveRows, line 59) lists the same ended rows as running.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/animatorApi.ts
- size: function
- cause: ended rows not filtered
- confidence: likely

## `axesOf` accepts a sparse array, whose hole becomes NaN in every axis read
- where: packages/animator/src/engine/axes.ts:69 (axesOf)
- scenario: `axesOf([1, , 2])`: `Array.prototype.every` skips holes, so the shape check passes with count 3; `to` (`slice`) keeps the hole, `add`/`write` read `undefined` there, and blits moves `NaN` on that axis. Should return null like any other non-numeric array.
- evidence: read
- severity: low
- size: line
- cause: `every` skips holes
- confidence: sure

## Files read
packages/animator/src/engine/animatorApi.ts
packages/animator/src/engine/axes.ts
packages/animator/src/engine/codec.ts
packages/animator/src/engine/codecVoice.ts
packages/animator/src/engine/completions.ts
packages/animator/src/engine/context.ts

<!-- done: 2 findings, files read: 6 -->
