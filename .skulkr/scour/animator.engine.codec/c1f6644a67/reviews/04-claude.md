## A path voice's velocity ignores the rate it plays at: paused, sped up or played backward it reports its forward 1× slope
- where: packages/animator/src/engine/codecVoice.ts:42 (pathVelocity)
- scenario: a path tween on a target is paused (`pauseKey`, rate 0), sped up (`setTimeScaleByKey(key, 3)`), or the animator runs backward (`setTimeScale(-1)`); a spring then interrupts it under the same key and takes `velocityUnder` (core.ts:200 reads `codec.own(id).velocity`). `pathVelocity` returns `(at(b) − at(a)) / ((b − a)·ms)` per second of voice time at rate 1 whatever the voice's `handle.rate`, so the spring is launched forward at full speed from a paused path, at a third of the real speed from a 3× one, and in the wrong direction from one running backward. It should scale by the rate the voice plays at (0 while paused, negative backward), as the motion it stands for does.
- evidence: read (codecVoice.ts pathVelocity, codec.ts `rate`, core.ts:200); whether blits' own tween `read` velocity is rate-scaled was not checked, so the comparison with a tween voice is inferred
- severity: low
- fix: packages/animator/src/engine/codecVoice.ts, packages/animator/src/engine/codec.ts
- size: function
- cause: slope taken in voice time, not scaled by voice rate
- confidence: likely

## A plain object with an own `__proto__` field is refused as unmovable, though the axes code is written to carry one
- where: packages/animator/src/engine/axes.ts:88 (axesOf)
- scenario: a value from `JSON.parse('{"__proto__": 1, "x": 2}')` has own keys `__proto__` and `x`; `keys.every((k) => typeof sample[k] === 'number')` reads `sample['__proto__']`, which is the prototype (an object), so `axesOf` returns null and the value cannot be animated — while `put`, `getOwn` and `setOwn` further down exist only to handle that field. The check should read the field with `getOwn(sample, k)`.
- evidence: read
- severity: low
- size: line
- cause: plain property read instead of getOwn
- confidence: sure

## Files read
packages/animator/src/engine/animatorApi.ts
packages/animator/src/engine/axes.ts
packages/animator/src/engine/codec.ts
packages/animator/src/engine/codecVoice.ts
packages/animator/src/engine/completions.ts
packages/animator/src/engine/context.ts

<!-- done: 2 findings, files read: 6 -->
