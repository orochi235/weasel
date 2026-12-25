## A subscriber can remove a new cycle before it starts watching its override
- where: packages/animator/src/colorCycle.ts:81 (cycleVertexColors)
- scenario: A color registry subscriber clears the new override synchronously when it is set, for example when the node is removed in response to an update. The cycle subscribes after that notification and starts a keep-alive for a cycle that no longer paints. With no subsequent registry change it keeps the frame loop running indefinitely.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorCycle.ts
- size: function
- cause: ownership checked only on later notifications
- confidence: sure

## Changing a reused options object's period changes an installed cycle
- where: packages/animator/src/colorCycle.ts:58 (cycleVertexColors)
- scenario: Start a cycle with an options object whose period is 1200 ms, then reuse that object for a second node after changing its period to 2400 ms. The first node also slows down and can jump phase. Its period should stay at the validated 1200 ms, just as its direction and easing stay at their initial values.
- evidence: read
- severity: low
- fix: packages/animator/src/colorCycle.ts
- size: line
- cause: callback reads period from mutable options
- confidence: sure

## A resize notification can invalidate the target before it is returned
- where: packages/animator/src/colorRegistry.ts:138 (ColorOverrideRegistry.target)
- scenario: A path has held colors from a canceled tween. Change its anchor count and start a new tween. A registry subscriber clearing overrides on that change can release the newly installed inactive row during the synchronous notification. The outer target call then throws looking up the removed row, or returns another node's target if the subscriber reused that row.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorRegistry.ts
- size: function
- cause: row lookup after synchronous notification
- confidence: sure

## Element target options accept incomplete and conflicting storage modes
- where: packages/animator/src/elementTarget.ts:31 (ElementTargetOptions)
- scenario: A caller migrating from an internally held value to a state getter can supply only the getter, which typechecks and throws on construction. Supplying value plus a getter and setter also typechecks, and the initial value is silently ignored. The documented storage modes should be enforced by the options type.
- evidence: read
- severity: low
- fix: packages/animator/src/elementTarget.ts
- size: design
- cause: independent optional fields for alternative storage modes
- confidence: sure

## A loop canceled during its child's start leaves the child running
- where: packages/animator/src/loop.ts:110 (createLoop)
- scenario: A watch listener cancels the loop by key when its first tween emits start. The loop's cancel callback sees current as null because the factory has not returned. Once the factory returns, tracked() is true because the loop was canceled, so the tween keeps running and producing updates after cancellation.
- evidence: read
- severity: medium
- fix: packages/animator/src/loop.ts
- size: function
- cause: cancellation during child registration drops the returned handle
- confidence: sure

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

<!-- done: 5 findings, files read: 14 -->
