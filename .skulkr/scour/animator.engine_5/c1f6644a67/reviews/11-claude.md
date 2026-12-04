# Findings: animator.engine_5

## An `onCancel` that cancels its own key, or everything, recurses until the stack overflows
- where: packages/animator/src/engine/table.ts:156 (retire), packages/animator/src/engine/table.ts:249 (cancelAll)
- scenario: `animator.tween({ cancelKey: 'x', onCancel: () => animator.cancel('x'), ... })`, then `animator.cancel('x')`, or an `onCancel` that calls `cancelAll()` or the animation's own `handle.cancel()`. `retire` runs `a.onCancel` while `a` is still in `animations` and still under its key, and nothing marks it as retiring. So the nested `cancelByKey` or `retire(id)` finds `a` again and runs its `onCancel` again, without end. `cancelAll` behaves the same way: its iterator still holds `a`, and a nested `cancelAll` walks it again. The result is a RangeError (stack overflow) out of the cancel, where it should cancel once. The comment at :179 says an `onCancel` may retire others, but nothing covers it reaching the animation that is already being retired.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/table.ts
- size: function
- cause: no re-entrancy guard; the row stays live during its own onCancel
- confidence: sure

## A spring voice that rewinds before its sibling stays frozen at its first frame if play turns forward again
- where: packages/animator/src/engine/rewinds.ts:42 (rate) / :47 (frame); packages/animator/src/engine/springVoices.ts:114 (rewound)
- scenario: Start a spring on a target, call `setTarget` partway through (this re-cues the move's voice with a fresh clock, later than the rest voice), and play the animator backward past that `setTarget` time. The move voice hits clock 0 and goes into `back`. `rewound()` is still false because the rest voice has not hit 0, so the animation keeps running. Now turn the animator forward again. `rewinds.rate` drops the voice from `backward` but leaves it in `back`, and blits has already taken it out of the mix. So every frame keeps adding that voice's `from` to the subject, and the move never travels on toward its destination: the target sits offset by the whole move. Whether it ever lands then depends on what a finished blits handle reports through `landed`/`landsIn`. The "plays no further either way" rule holds for a voice whose animation then ends, which is all a tween ever has. It does not hold for a spring that has a second voice still running.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/rewinds.ts, packages/animator/src/engine/springVoices.ts (re-cue a rewound voice from its first frame when its rate turns non-negative, or treat a partly rewound spring as ended)
- size: function
- cause: rewound state is per voice, and playback can turn forward while only part of the spring has rewound
- confidence: likely

## A spring or coast with no `onTick` deferred to Infinity is never ticked while it plays backward
- where: packages/animator/src/engine/schedule.ts:83 (wait)
- scenario: Use `restThreshold: 0` (settle 0, so `landsIn` is Infinity) with no `onTick`. The spring's `restWaits.again` calls `ctx.defer(id, Infinity)`. Then play the animator backward. `wait` ticks a backward animation every frame only when `a.due < Infinity`, so this one stays unticked. It never reaches the `scale < 0 && nowMs <= 0` end in offsetPhysics' tick and never finishes at its start, even though `wait`'s comment says a backward animation "ends where its clock gets back to 0, which no `due` ahead of it marks". Holds that use `due: Infinity` need the exemption; this caller does not.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/schedule.ts, packages/animator/src/engine/offsetPhysics.ts
- size: function
- cause: Infinity `due` means both "never tick" (holds) and "lands at no known time"
- confidence: likely

## Files read
packages/animator/src/engine/rewinds.ts
packages/animator/src/engine/roster.ts
packages/animator/src/engine/schedule.ts
packages/animator/src/engine/springVoices.ts
packages/animator/src/engine/table.ts
packages/animator/src/engine/tweenAnimation.ts
packages/animator/src/engine/wakes.ts

<!-- done: 3 findings, files read: 7 -->
