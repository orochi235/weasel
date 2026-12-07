## A target spring or coast accepts infinite stiffness, damping or mass, which the plain spring refuses
- where: packages/animator/src/engine/offsetPhysics.ts:11 (constantsFor)
- scenario: `animator.spring({ target, to, damping: Infinity })` (or `stiffness: Infinity`, `mass: Infinity`) passes `!(c.damping > 0)` etc., since `Infinity > 0`, and starts blits' closed form on non-finite constants, whose values go NaN or freeze. The same options without a target throw at the call in `startPhysics` (physicsAnimation.ts:41, `Number.isFinite(mass + damping + stiffness)`), whose comment says such a motion "never rests, and ticks NaN". One question, whether a constant is usable, is answered two ways; `constantsFor` should also refuse a non-finite constant.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/offsetPhysics.ts
- size: line
- cause: positivity check without finiteness check
- confidence: likely

## A plain spring with `to` and stiffness 0 (or damping 0) never ends, where the target path refuses it
- where: packages/animator/src/engine/physicsAnimation.ts:66 (startPhysics, `landed`)
- scenario: `animator.spring({ from: 0, to: 100, stiffness: 0, velocity: 5, onTick })`: validation allows `stiffness >= 0`, and `landed()` is `codec.landed(id) && !(target && stiffness === 0)`, so it is false forever. Once blits' coast has stopped, `landsIn` is 0, so every frame ticks `onTick` with the same value and `onDone` never comes: a frame loop held open for the animator's life. `damping: 0` with stiffness > 0 likewise oscillates forever and never lands. The target path (`constantsFor`, offsetPhysics.ts:13) refuses exactly these inputs at the call ("needs positive damping and mass, and stiffness to reach `to`"), so the same options throw with a target and run forever without one. Either refuse them here too, or end the spring where its coast stops.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/physicsAnimation.ts
- size: line
- cause: two validation rules for one spring
- confidence: likely

## Files read
packages/animator/src/engine/lanes.ts
packages/animator/src/engine/offsetPhysics.ts
packages/animator/src/engine/offsetTween.ts
packages/animator/src/engine/offsets.ts
packages/animator/src/engine/physicsAnimation.ts

<!-- done: 2 findings, files read: 5 -->
