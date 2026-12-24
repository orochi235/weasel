## Callback stagger spring options advertise an ignored interpolator

- where: packages/animator/src/staggerTypes.ts:54 (StaggerSpringOptions)
- scenario: A caller configures a callback-form stagger spring with a custom interpolate function. The builder type exposes it without the deprecation on SpringOptions.interpolate, and the spring runs without calling it. The stagger options should reject this setting since spring physics advances each component independently.
- evidence: read
- severity: low
- fix: same as where
- size: design
- cause: deprecated no-op copied into builder options
- confidence: sure

## A delayed factory can make two staggers wait on each other forever

- where: packages/animator/src/stagger.ts:284 (runStagger)
- scenario: Assign two handles a and b from stagger calls on the same animator, with each stagger having one item delayed by 50 ms. Have a's factory return b and b's factory return a. Both factories return live handles of the correct type, and neither returns its own handle. Each then waits for the other to leave, so both stay active indefinitely after all work has stopped. The dependency cycle should be rejected.
- evidence: read
- severity: medium
- fix: packages/animator/src/supervisor.ts, packages/animator/src/engine/animatorApi.ts
- size: design
- cause: only direct self-dependency checked
- confidence: sure

## Rejecting a foreign child leaves local animations from the failed factory running

- where: packages/animator/src/stagger.ts:298 (runStagger)
- scenario: An item factory starts a local highlight tween and accidentally returns an existing handle from a second animator. Stagger rejects the foreign handle and cancels previously adopted children, but the local highlight still runs even though the item start failed. The same highlight would be cleaned up if the factory threw or returned its own stagger handle.
- evidence: read
- severity: medium
- fix: same as where
- size: function
- cause: ownership validation outside start rollback
- confidence: sure

## An already-due negative delay loses its elapsed time at startup

- where: packages/animator/src/stagger.ts:158 (CompositeHandle.startDue)
- scenario: Give a two-item stagger an absolute delay function returning -50 ms for the first item and 50 ms for the second, to open halfway through the first item's 100 ms linear tween. The first factory runs immediately but its tween starts at the beginning because the delay is clamped to zero when computing elapsed time. The documented absolute delay places that tween 50 ms into its run.
- evidence: read
- severity: low
- fix: same as where
- size: line
- cause: clamped due time in elapsed calculation
- confidence: sure

## A parent stagger replaces its child's configured playback speed

- where: packages/animator/src/stagger.ts:205 (CompositeHandle.applyTimeScale)
- scenario: A stagger factory starts a tween, sets its handle to half speed, and returns it. Setting the stagger to double speed puts the tween at double speed as well, so it completes four times as fast as before while the stagger's delays speed up by only a factor of two. Returning the stagger to scale 1 leaves the tween at normal speed and loses its configured half speed.
- evidence: read
- severity: medium
- fix: same as where
- size: design
- cause: inherited rate overwrites child rate
- confidence: sure

## Resuming a stagger also resumes children that were already paused

- where: packages/animator/src/stagger.ts:197 (CompositeHandle.applyResume)
- scenario: An item factory starts a tween, pauses its handle until an asset is ready, and returns it. Pause and resume the owning stagger while the asset is still loading. The stagger resumes that tween unconditionally, so it advances before the caller releases its own pause.
- evidence: read
- severity: medium
- fix: same as where
- size: design
- cause: composite and child share one pause flag
- confidence: sure

## Files read

packages/animator/src/slew.ts
packages/animator/src/stagger.ts
packages/animator/src/staggerTypes.ts
packages/animator/src/supervisor.ts
packages/animator/src/tableMoves.ts

<!-- done: 6 findings, files read: 5 -->
