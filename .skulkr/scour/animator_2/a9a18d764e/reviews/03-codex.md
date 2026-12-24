## Rejecting a foreign stagger handle leaves local animations started by that factory running
- where: packages/animator/src/stagger.ts:298 (runStagger)
- scenario: A factory starts a local tween, then accidentally returns a handle from another animator. The foreign-handle check throws and cancels earlier stagger items, but the new local tween is already outside the start rollback and was never added as a child. It continues moving after the stagger failed.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: ownership validation outside start rollback
- confidence: sure

## Nested stagger factories can create a completion cycle
- where: packages/animator/src/stagger.ts:287 (runStagger)
- scenario: Start stagger A with an immediate factory that returns stagger B, then have B's delayed factory return the captured A handle. Both ids are owned by the animator and different from the supervisor checking them. Once B starts its item, A waits for B and B waits for A indefinitely, keeping both active in an otherwise idle animation.
- evidence: read
- severity: medium
- fix: packages/animator/src/supervisor.ts
- size: design
- cause: only direct self-ownership checked
- confidence: sure

## A stagger's resume unpauses children that were paused independently
- where: packages/animator/src/stagger.ts:199 (CompositeHandle.applyResume)
- scenario: A factory returns a tween and keeps its handle. Pause the tween separately, then pause and resume the whole stagger. The tween starts moving despite the caller never resuming it. The composite applies resume to every child without remembering the child's own pause.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: shared pause bit for independent controls
- confidence: sure

## A stagger rate change discards its children's individually set rates
- where: packages/animator/src/stagger.ts:205 (CompositeHandle.applyTimeScale)
- scenario: A factory starts a tween and sets its rate to 0.5 before returning it. Speed the stagger up to 2, then set its rate back to 1. The tween now runs at 1, so a temporary adjustment permanently removes its individual pacing.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: supervisor rate overwrites child rate
- confidence: sure

## Callback overloads can move targets with an unrelated value type
- where: packages/animator/src/staggerTypes.ts:130 (StaggerBuilder)
- scenario: Pass a collection typed as readonly object[] containing a real numeric target, then call the documented callback-style tween with string endpoints, a string interpolator and onTick. OffTargets permits this because object does not extend Target. Runtime perItem recognizes the target and routes the string endpoints into a numeric target tween, which rejects the input instead of running the callback tween allowed by the overload. The same mismatch applies to spring with an object of numeric fields in place of the string.
- evidence: read
- severity: medium
- fix: packages/animator/src/stagger.ts
- size: design
- cause: implicit target selection disagrees with static overload
- confidence: sure

## Files read

packages/animator/src/slew.ts
packages/animator/src/stagger.ts
packages/animator/src/staggerTypes.ts
packages/animator/src/supervisor.ts
packages/animator/src/tableMoves.ts

<!-- done: 5 findings, files read: 5 -->
