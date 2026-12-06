## A trim target moved by a decay, a physics coast or a hold paints nothing until that animation ends
- where: packages/animator/src/trimRegistry.ts:162 (edgeOf), also :80 (has), :113 (target's `set`)
- scenario: `animator.decay({ target: animator.trimOverrides.target(id, 'end'), velocity: -0.5 })` (or `physics` with `to: null`, or `animator.hold({ target, value: 0.3 })`) on an edge with no `set` override. None of these commits at start (only an animation with a destination calls `commitOrLeave` → `s.set`), so the slot's `painted` stays false while it runs. `edgeOf(undefined, slot)` then returns `undefined` and `has(id)` is false, so the stroke shows its authored trim for the whole coast or hold. When it stops or is released, `set` finally runs, `painted` flips and the edge jumps to the end value. With a `set` override on that edge, `painted && active` is false too, so the coast's or hold's offset is dropped from `set + read() - value`. It should paint `target.read()` (or the offset over `set`) whenever the target is active, as it already does for a tween or spring.
- evidence: read (engine/offsets.ts `attach` raises `live` with no commit; engine/holds.ts `enterHold` attaches with no `set`; engine/context.ts `commitOrLeave` is the start-time commit, used only where there is a destination)
- severity: medium
- size: line
- cause: "painted" set only by a commit, not by the target being active
- confidence: likely

## Files read
packages/animator/src/target.ts
packages/animator/src/targetTable.ts
packages/animator/src/targetTypes.ts
packages/animator/src/trimRegistry.ts
packages/animator/src/types.ts
packages/animator/src/useAnimator.ts
packages/animator/src/useAnimatorOptions.ts

<!-- done: 1 findings, files read: 7 -->
