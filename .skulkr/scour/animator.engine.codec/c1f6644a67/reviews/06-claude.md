# animator.engine_1 findings

## axesOf accepts an empty array but rejects an empty object, so a zero-axis value is answered two ways
- where: packages/animator/src/engine/axes.ts:69 (axesOf)
- scenario: `axesOf([])` returns axes with `count: 0` (`[].every(...)` is true), so a tween/spring over `[]` goes on to `lanes.join(0, …)` and cues a zero-axis voice; `axesOf({})` returns null (`keys.length === 0` check) and the caller reports an unmovable shape. The same "nothing to move" value is accepted on one path and refused on the other; one of the two should be the rule (most likely refuse both, as the object branch does).
- evidence: read
- severity: low
- fix: packages/animator/src/engine/axes.ts
- size: line
- cause: missing length check on the array branch
- confidence: likely

## Files read
packages/animator/src/engine/animatorApi.ts
packages/animator/src/engine/axes.ts
packages/animator/src/engine/codec.ts
packages/animator/src/engine/codecVoice.ts
packages/animator/src/engine/completions.ts
packages/animator/src/engine/context.ts

<!-- done: 1 findings, files read: 6 -->
