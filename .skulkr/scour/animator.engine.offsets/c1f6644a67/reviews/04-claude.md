# animator.engine_4 findings

## A plain spring or coast accepts NaN or infinite `from`/`to`/`velocity`, which the target path refuses
- where: packages/animator/src/engine/physicsAnimation.ts:43 (startPhysics, checkShape)
- scenario: `animator.spring({ from: 0, to: NaN, onTick })` (or `velocity: Infinity`, or `setTarget(NaN)` / `setVelocity([NaN, 0])` later) passes `checkShape`, which checks only the shape. The voice never lands and `onTick` gets NaN every frame for as long as the animator runs; the guard just above it is there to stop exactly this ("it never rests, and ticks NaN"), but it covers only the constants. On a target the same values throw at the call (`axesFor` in offsets.ts checks `Number.isFinite`), so one question gets two answers.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/physicsAnimation.ts
- size: function
- cause: shape check without a finiteness check
- confidence: likely

## A target spring accepts infinite stiffness, damping or mass, which the plain spring refuses
- where: packages/animator/src/engine/offsetPhysics.ts:11 (constantsFor)
- scenario: `animator.spring({ target, to: 10, stiffness: Infinity })` passes, because `constantsFor` checks only `> 0`. blits gets an infinite constant and the target's offset turns NaN or never lands. `startPhysics` refuses the same options with `Number.isFinite(mass + damping + stiffness)`, so a spring is checked one way off a target and another way on one.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetPhysics.ts, packages/animator/src/engine/physicsAnimation.ts
- size: line
- cause: finiteness check missing from one of two constant checks
- confidence: likely

## A plain spring with a `to` and stiffness 0 never ends and ticks every frame forever
- where: packages/animator/src/engine/physicsAnimation.ts:69 (startPhysics, landed)
- scenario: `animator.spring({ from: 0, to: 100, stiffness: 0, velocity: 5, onTick })`, or a coast later given `setTarget(100)` with stiffness 0. `landed()` is `false` whenever `target && stiffness === 0`. Once blits lands the coast, `landsIn` is 0, so every tick reads again, calls `onTick` and returns false. The animation never finishes, never calls `onDone`, and keeps the frame loop awake. On a target the same options throw at the start (`constantsFor`, with `toward`) and at `setTarget` ("setTarget needs a positive stiffness"). The plain path should refuse them too, or end where the coast stops.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/physicsAnimation.ts
- size: function
- cause: unreachable target treated as never landed instead of refused
- confidence: likely

## An unknown `preset` silently falls back to the default constants, and preset names are looked up through the prototype chain
- where: packages/animator/src/engine/physicsAnimation.ts:7 (resolveSpringConstants)
- scenario: `spring({ preset: 'bouncy-typo', ... })` runs with stiffness 170 and damping 26, and nothing reports the typo. `preset: 'toString'` or `'constructor'` finds a function on `Object.prototype` through `SPRING_PRESETS[o.preset]` and also falls back without a word. Both the plain and the target spring resolve presets this way. An unknown name should throw, using an own-property lookup.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/physicsAnimation.ts
- size: line
- cause: unchecked keyed lookup, option dropped
- confidence: sure

## Files read
packages/animator/src/engine/lanes.ts
packages/animator/src/engine/offsetPhysics.ts
packages/animator/src/engine/offsetTween.ts
packages/animator/src/engine/offsets.ts
packages/animator/src/engine/physicsAnimation.ts

<!-- done: 4 findings, files read: 5 -->
