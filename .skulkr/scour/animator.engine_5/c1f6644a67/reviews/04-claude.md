## `finish` never asks for the frame a target that came to rest is owed, where `retire` does
- where: packages/animator/src/engine/table.ts:231 (createTable → finish)
- scenario: a fixed hold (`animator.hold({ target, value: 50 })`, `idle: true`, `due: Infinity`) is the only animation, so once its first frame has run the frame loop sleeps (frame.ts:144 asks for the next frame only while `table.awake`). `hold.release({ commit: false })` runs outside a frame: `leaveHold` → `targets.detach` puts the target in `rested` ("the caller shows what is left"), then `ctx.finish(id)` → `table.finish`, which removes the row and fires completion but never calls `host.requestFrame()`. No frame comes, so `targets.show()` never runs for the rested target and it keeps showing 50 rather than falling back to its committed value until some other animation starts. `retire` (table.ts:166) covers the same case with `if (host.resting() && !host.framing()) host.requestFrame()`; `finish` answers that decision differently. The same applies to every other caller of `ctx.finish` outside a frame: `holdRows` release (holdRows.ts:90), handoff `takeBack` (handoff/run.ts:62), offsetPhysics `restWaits` (offsetPhysics.ts:94). useAnimator.hold.test.tsx:366 doesn't catch it, because the frame `register` asked for is still pending when it releases.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/table.ts
- size: line
- cause: resting-target frame request only on the cancel path
- confidence: likely

## A spring voice that has rewound stays frozen at its first frame once the animation plays forward again
- where: packages/animator/src/engine/rewinds.ts:41 (createRewinds → rate / frame)
- scenario: an offset spring with two voices (`createSpringVoices`: a move plus a rest/push cued later) is played backward (`animator.setTimeScale(-1)` or a per-animation negative scale). The voice cued later gets back to its start first: blits marks it `done`, `frame()` puts it in `back`, and from then on adds its `from` into the subject's cols every frame. The other voice hasn't rewound, so `SpringVoices.rewound()` is false and the animation keeps running. If the caller now flips to forward, `rate(v, 1)` drops the voice from `backward` but leaves it in `back` ("plays no further either way"). Its blits handle is done, so it never plays its part of the spring forward again: the spring's sum is wrong for the rest of the run (it shows the frozen voice's first frame, not the motion it should replay), and `codec.landed` / `landsIn` read a handle that has stopped. A playhead scrubbed backward and then forward, which timeline UIs do routinely, reaches this. The fix is to re-cue the voice from its first frame when its rate goes positive again (or to keep blits from retiring it).
- evidence: read
- severity: low
- fix: packages/animator/src/engine/rewinds.ts, packages/animator/src/engine/codec.ts
- size: function
- cause: rewound voice never re-cued on forward rate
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
