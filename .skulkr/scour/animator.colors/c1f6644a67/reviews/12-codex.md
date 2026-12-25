## A registry listener can replace a new cycle before it installs its cleanup
- where: packages/animator/src/colorCycle.ts:79 (cycleVertexColors)
- scenario: Subscribe to the registry to clear a node's stroke override when it appears, then start a cycle on that stroke. The synchronous set notification clears the override before the cycle subscribes. The now-invisible cycle keeps requesting frames until another registry change or explicit cancellation.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorCycle.ts
- size: function
- cause: replacement listener installed after synchronous notification
- confidence: sure

## A cycle reads later changes to its options without validating them
- where: packages/animator/src/colorCycle.ts:58 (cycleVertexColors)
- scenario: Start a cycle with a 1,000 ms period, then change the same settings object's period to 2,000 ms for the next cycle. The running cycle immediately changes phase. Other cycle settings are captured at installation, and the mutable period can also bypass the installation validation.
- evidence: read
- severity: low
- fix: packages/animator/src/colorCycle.ts
- size: line
- cause: duration read from caller-owned options on each paint
- confidence: sure

## A loop can leave its child running when canceled during the child's start
- where: packages/animator/src/loop.ts:104 (createLoop)
- scenario: A watch listener cancels a named loop when its first tween emits start. The loop's cancel callback sees current still null, and the returned tween is skipped by tracked() because canceled is now true. The tween continues after the parent was canceled.
- evidence: read
- severity: medium
- fix: packages/animator/src/loop.ts
- size: function
- cause: child registration emits before ownership is recorded
- confidence: sure

## Calling next again from an old pass starts overlapping children
- where: packages/animator/src/loop.ts:79 (createLoop)
- scenario: A pass forwards next to both its completion and a skip control. Skip advances to pass 1. When pass 0 completes, its callback advances again, overwriting the handle to pass 1 with pass 2. Canceling the loop then leaves pass 1 running.
- evidence: read
- severity: medium
- fix: packages/animator/src/loop.ts
- size: function
- cause: shared continuation has no pass identity
- confidence: sure

## Loop ownership can accept another animator's handle with a matching id
- where: packages/animator/src/loop.ts:105 (createLoop)
- scenario: Two hosted animators issue the same numeric id. A loop factory accidentally returns the second animator's tween whose id the first animator already issued. The ownership check accepts it and watches an unrelated local entry, so the loop can cancel early or wait on the wrong animation.
- evidence: read
- severity: low
- fix: packages/animator/src/loop.ts, packages/animator/src/supervisor.ts
- size: design
- cause: ownership inferred from animator-local numeric id
- confidence: sure

## Clearing a color override can delete a replacement installed by a listener
- where: packages/animator/src/colorRegistry.ts:70 (ColorOverrideRegistry.clear)
- scenario: A canceled color tween leaves a painted slot and a subscriber installs a static fallback when the clear notification arrives. Clearing the slot synchronously notifies the subscriber via release(), then clear() looks up the newly installed override and deletes it in the same call.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorRegistry.ts
- size: function
- cause: notification midway through clearing the slot and override
- confidence: sure

## Inline styles remain when a later target value omits a property
- where: packages/animator/src/elementTarget.ts:67 (writeStyle)
- scenario: An element target maps a numeric value to an opacity override below 1 and returns an empty style map at 1 to restore stylesheet opacity. A tween to 1 leaves the previous inline opacity in place because absent keys are never removed.
- evidence: read
- severity: medium
- fix: packages/animator/src/elementTarget.ts
- size: function
- cause: inline style writes never reconcile previously written keys
- confidence: likely

## Files read
packages/animator/src/animatorEvents.ts
packages/animator/src/axisNames.ts
packages/animator/src/colorArrays.ts
packages/animator/src/colorCycle.ts
packages/animator/src/colorHelpers.ts
packages/animator/src/colorInterpolate.ts
packages/animator/src/colorRegistry.ts
packages/animator/src/createHostedAnimator.ts
packages/animator/src/elementTarget.ts
packages/animator/src/index.ts
packages/animator/src/loop.ts
packages/animator/src/observe.ts
packages/animator/src/pbt.fixture.ts
packages/animator/src/react.ts
<!-- done: 7 findings, files read: 14 -->
