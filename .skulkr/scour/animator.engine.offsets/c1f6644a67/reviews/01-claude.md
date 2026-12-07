## A spring or coast on a target accepts non-finite stiffness, damping or mass, which the plain spring refuses
- where: packages/animator/src/engine/offsetPhysics.ts:11 (constantsFor)
- scenario: `animator.spring({ target, to, stiffness: Infinity })` (or `damping: Infinity`, `mass: Infinity`) passes `constantsFor`, since `Infinity > 0` holds, and goes to blits' closed forms, which turn it into NaN/Infinity offsets on the target. `startPhysics` (physicsAnimation.ts:40) refuses the same constants with `!Number.isFinite(mass + damping + stiffness)`. The same question, whether these constants are usable, gets two different answers on the two paths. The target path should refuse them too.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetPhysics.ts
- size: line
- cause: missing finiteness check
- confidence: likely

## A plain spring given `to` and stiffness 0 never ends: it ticks every frame forever and never calls onDone
- where: packages/animator/src/engine/physicsAnimation.ts:40 (startPhysics), :63 (landed)
- scenario: `animator.spring({ from: 0, to: 100, stiffness: 0, onTick })` passes validation (`stiffness >= 0`). `landed()` is hard-wired false while `target && stiffness === 0`. So once blits lands the coast, `restFrom = nowMs + codec.landsIn(id)` (0 once landed) and the animation ticks `onTick` with the same value every frame. It never reaches `end()`, never calls `onDone`, and keeps the frame loop awake indefinitely. `setTarget(x)` on a stiffness-0 spring has the same effect. The target path refuses this case at start (offsetPhysics.ts:13, "stiffness to reach `to`") and in `setTarget` (offsetPhysics.ts:164). The plain path should refuse it the same way, or end where the coast stops.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/physicsAnimation.ts
- size: function
- cause: validation differs from the offset path; landed forced false with no exit
- confidence: likely

## An unknown spring `preset` is silently ignored, and the preset name is looked up through the prototype chain
- where: packages/animator/src/engine/physicsAnimation.ts:7 (resolveSpringConstants)
- scenario: `preset: 'wobbly'` (a typo, or a name that isn't in `SPRING_PRESETS`) finds nothing, and the spring silently runs on the defaults (170/26/1) when the caller asked for a named feel. `preset: 'constructor'` or `'toString'` finds `Object`'s members through the prototype chain and also falls through to the defaults. The option is dropped with no error. It should be an own-property lookup that throws on an unknown name.
- evidence: read
- severity: low
- size: line
- cause: unchecked user-keyed table lookup
- confidence: sure

## Files read
packages/animator/src/engine/lanes.ts
packages/animator/src/engine/offsetPhysics.ts
packages/animator/src/engine/offsetTween.ts
packages/animator/src/engine/offsets.ts
packages/animator/src/engine/physicsAnimation.ts

<!-- done: 3 findings, files read: 5 -->
