## A spring or coast on a target accepts infinite stiffness, damping or mass, which a spring without a target refuses
- where: packages/animator/src/engine/offsetPhysics.ts:11 (constantsFor)
- scenario: `animator.spring({ target, to, stiffness: Infinity })` (or `damping: Infinity`, `mass: Infinity`) passes `c.stiffness > 0` / `c.damping > 0` / `c.mass > 0`, so blits' closed forms get an infinite constant and the target shows NaN or never lands. The same options with no `target` are refused up front by `startPhysics` (`!Number.isFinite(mass + damping + stiffness)`, physicsAnimation.ts:40). `animatorApi.ts:126` validates neither path, and `handoff/start.ts` reuses `constantsFor`, so the compositor path lets them through too. Both paths should refuse non-finite constants.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetPhysics.ts
- size: line
- cause: finiteness check present on one path only
- confidence: sure

## A spring with a `to` and stiffness 0 (no target) never ends, but the same spring on a target is refused
- where: packages/animator/src/engine/physicsAnimation.ts:39 (startPhysics), :61 (landed)
- scenario: `animator.spring({ from: 0, to: 100, stiffness: 0, damping: 26, onTick })` passes the constant check (`stiffness >= 0`). `landed()` is forced to false whenever `target && stiffness === 0`, so once blits lands the coast, each tick sets `restFrom = nowMs + landsIn` (about 0). The tick returns false forever, calling `onTick` every frame, keeping the frame loop alive, and never calling `onDone`. `startOffsetPhysics` answers the same input with a throw (`constantsFor` needs `stiffness > 0` when there is a `to`). One of the two answers should hold for both paths: refuse it, or end when the coast stops.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/physicsAnimation.ts
- size: line
- cause: stiffness-0-with-target decided two ways
- confidence: likely

## Files read
packages/animator/src/engine/lanes.ts
packages/animator/src/engine/offsetPhysics.ts
packages/animator/src/engine/offsetTween.ts
packages/animator/src/engine/offsets.ts
packages/animator/src/engine/physicsAnimation.ts

<!-- done: 2 findings, files read: 5 -->
