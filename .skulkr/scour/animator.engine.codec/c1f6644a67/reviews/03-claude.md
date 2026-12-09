## `isActive` answers true for an animation that has already finished, from inside its own `onDone`
- where: packages/animator/src/engine/animatorApi.ts:151 (createAnimatorApi, `isActive`)
- scenario: `animator.tween({ ..., cancelKey: 'fade', onDone: () => { if (!animator.isActive('fade')) cleanup(); } })`. When the tween ends, its tick calls `ctx.reportEnd(id)` and then `o.onDone()` (tweenAnimation.ts:77-78), but the entry stays in `table.animations` and in the roster's `byKey` set until `frame.ts:134` calls `table.finish` after the frame's ticks. So `isActive('fade')` and `isActive()` both return true for the finished tween, and `cleanup()` never runs. `Animator.isActive` is documented as "True iff at least one animation is active" (types.ts:184); an entry marked `ended` is not active. `live()` (`liveRows`) lists the same ended entries as running too.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/animatorApi.ts
- size: function
- cause: ended-but-unfinished rows not skipped
- confidence: sure

## A tween stopped before its first frame stays in the codec's `queue` until a frame runs
- where: packages/animator/src/engine/codec.ts:105 (createCodec, `stop`)
- scenario: start target tweens, then `cancelAll()` before the next frame. Each `codec.stop(id)` clears `v.queued` and removes the voice from `voices`, but leaves it in `queue`. `cancelAll` then halts the frame loop, so `frame()` (the only thing that empties `queue`) may not run again for a long time. Until it does, `queue` keeps every such Voice alive, along with its slot, its lane's mix, and the caller's `TweenStart` (`ease` and the arrays it closes over). The amount is bounded by how many tweens started since the last frame, but none of it is used.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/codec.ts
- size: line
- cause: stop doesn't splice the queue
- confidence: sure

## `axesOf` accepts an empty array but refuses an empty object
- where: packages/animator/src/engine/axes.ts:69 (axesOf)
- scenario: `axesOf({})` returns null (line 89 requires `keys.length > 0`), so `createTarget` and `spring` refuse it. `axesOf([])` instead returns axes with `count: 0` and `shape: 'array:0'`, so `createTarget({ get: () => [] })` and `spring({ from: [] })` are accepted and give the codec a voice on 0 axes. The same question, whether a value with no axes can be moved, gets two different answers depending on the container.
- evidence: read
- severity: low
- size: line
- cause: missing length check on the array branch
- confidence: sure

## Files read
packages/animator/src/engine/animatorApi.ts
packages/animator/src/engine/axes.ts
packages/animator/src/engine/codec.ts
packages/animator/src/engine/codecVoice.ts
packages/animator/src/engine/completions.ts
packages/animator/src/engine/context.ts

<!-- done: 3 findings, files read: 6 -->
