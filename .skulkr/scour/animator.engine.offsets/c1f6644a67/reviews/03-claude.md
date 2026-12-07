## A target's getter (or its axes' `add`) that throws during `show` escapes the frame, though `shown` exists to keep a throwing target from stopping the frame loop
- where: packages/animator/src/engine/offsets.ts:258 (createTargetBook → show), also :259 and :266 (showNow)
- scenario: a target whose `get` throws (e.g. reads a ref torn down mid-animation), or whose `axes.add` throws, while an animation moves it. `show()` evaluates `readTarget(s)` / `s.get()` as the argument to `shown`, outside the `try` around `s.show!(value)`. The throw leaves `show()`, so the frame stops along with every other animation, and later targets in `showing`, the `rested` set and `publish()` are skipped for that frame. It should go through `stop(s, …)` the way a throwing `show` or `publish` does.
- evidence: read (readTarget, target.ts:298, calls `s.get()` and `axes.add`)
- severity: medium
- fix: packages/animator/src/engine/offsets.ts
- size: function
- cause: value read outside the guarded try
- confidence: sure

## A spring or coast on a target accepts infinite stiffness, damping or mass, which the plain physics form refuses
- where: packages/animator/src/engine/offsetPhysics.ts:11 (constantsFor)
- scenario: `animator.spring({ target, to, stiffness: Infinity })` (or `mass: Infinity`, `damping: Infinity`). `!(c.stiffness > 0)` and its siblings let `Infinity` through, so blits' closed forms get infinite constants and produce NaN or Infinity offsets, and the target shows NaN and never lands. `startPhysics` (physicsAnimation.ts:40) refuses the same constants with `Number.isFinite(mass + damping + stiffness)`. The one question, which constants are valid, gets two answers.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/offsetPhysics.ts
- size: line
- cause: missing finiteness check
- confidence: likely

## A plain physics animation with a `to` and `stiffness: 0` never ends and ticks every frame forever
- where: packages/animator/src/engine/physicsAnimation.ts:64 (startPhysics, `landed`)
- scenario: `animator.physics({ from: 0, to: 100, stiffness: 0, damping: 10, velocity: 5, onTick })`, which validation allows (`stiffness >= 0`). `landed()` is pinned false while `target && stiffness === 0`. Once the coast stops, `codec.landsIn` has nothing left to wait for, so `restFrom = nowMs + ~0` and every frame calls `onTick` with the same value. The frame loop stays awake and `onDone` never fires, and the handle can't change stiffness to rescue it. It should end where the coast stops (without jumping to `to`), or be refused up front the way `constantsFor` refuses it for targets.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/physicsAnimation.ts
- size: line
- cause: landing suppressed with no other end
- confidence: likely

## Files read
packages/animator/src/engine/lanes.ts
packages/animator/src/engine/offsetPhysics.ts
packages/animator/src/engine/offsetTween.ts
packages/animator/src/engine/offsets.ts
packages/animator/src/engine/physicsAnimation.ts

<!-- done: 3 findings, files read: 5 -->
