## Replacing a cycle from a registry subscriber leaves its keep-alive running
- where: packages/animator/src/colorCycle.ts:80 (cycleVertexColors)
- scenario: A registry subscriber clears or replaces a newly installed cycle during the notification from set. The cycle subscribes after that notification and still creates a keep-alive. With no subsequent registry changes, redraws keep running indefinitely after the cycle stopped painting.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorCycle.ts
- size: function
- cause: subscription starts after synchronous installation notification
- confidence: sure

## Hosted disposal leaves paint from animations started after disposal
- where: packages/animator/src/createHostedAnimator.ts:51 (sweep)
- scenario: Dispose a hosted animator, then start a vertex-color tween with its documented from and to arrays. The tween can commit its starting colors at registration. The microtask cancels the tween with the ordinary commit behavior, and the cancellation sweep never clears the registry, so the disposed animator can retain and resolve those colors.
- evidence: read
- severity: medium
- fix: packages/animator/src/createHostedAnimator.ts
- size: function
- cause: deferred teardown cancels without clearing overrides
- confidence: likely

## Canceling a loop during its child's start can leave the child running
- where: packages/animator/src/loop.ts:110 (createLoop)
- scenario: A watch listener calls cancelKey for the loop when its first tween emits start. The loop cancellation sees current as null. The tween registration returns normally, and tracked skips assigning or canceling the newly created child. It keeps animating after the loop was canceled.
- evidence: read
- severity: medium
- fix: packages/animator/src/loop.ts
- size: function
- cause: child ownership assigned after synchronous cancellation window
- confidence: sure

## Loops can wait forever on their own handle or another loop in a cycle
- where: packages/animator/src/loop.ts:105 (createLoop)
- scenario: A later factory pass returns the already assigned outer loop handle by mistake. It belongs to the same animator, so the ownership check passes and the loop waits for its own retirement. Nothing can advance the pass, and the supervisor keeps requesting frames until externally canceled.
- evidence: read
- severity: medium
- fix: packages/animator/src/loop.ts
- size: function
- cause: missing cycle check on loop dependencies
- confidence: sure

## Calling a pass's continuation twice skips the next pass and leaves its child running
- where: packages/animator/src/loop.ts:80 (createLoop)
- scenario: A factory wires the same continuation to two completion paths, and both call it. The first call starts the next tween. The second advances the shared pass counter again and overwrites current without canceling that tween. The skipped tween can still write values and call the same continuation later.
- evidence: read
- severity: medium
- fix: packages/animator/src/loop.ts
- size: function
- cause: shared continuation has no pass identity
- confidence: sure

## A stagger with step-start easing changes anchors before their delay expires
- where: packages/animator/src/colorHelpers.ts:204 (staggerVertexColors)
- scenario: Use two anchors, anchorMs 100, perAnchorDelay 100, and the supported easing { steps: 4, jump: 'start' }. At 50 ms the second anchor has not started, but its negative local time is clamped to zero and eased to one quarter. It should still show its from color.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorHelpers.ts
- size: line
- cause: easing applied to anchors before their start time
- confidence: sure

## Staggering passes a different array shape to the shared custom interpolator
- where: packages/animator/src/colorHelpers.ts:208 (staggerVertexColors)
- scenario: Replace a two-anchor tween with a stagger while keeping its ColorInterpolate function, which couples the two anchors to preserve their relative brightness. The former supplies both anchors, but the latter calls the function with only four channels, so an access to the second anchor produces undefined and can paint invalid colors. The stagger options use the same array interpolator type without documenting the single-anchor calling convention.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorHelpers.ts, packages/animator/src/colorInterpolate.ts
- size: design
- cause: one interpolator contract serves different input shapes
- confidence: sure

## Element targets retain inline properties omitted by the next style
- where: packages/animator/src/elementTarget.ts:67 (writeStyle)
- scenario: Map an open value to { opacity: 1, transform: 'translateX(20px)' } and a closed value to { opacity: 0.5 }, letting the stylesheet determine the closed transform. The element keeps the inline translation after it reaches the closed value because the writer only sets keys in the new style.
- evidence: read
- severity: medium
- fix: packages/animator/src/elementTarget.ts
- size: function
- cause: previous inline property set is never reconciled
- confidence: sure

## Element target options accept storage configurations that throw or ignore the initial value
- where: packages/animator/src/elementTarget.ts:32 (ElementTargetOptions)
- scenario: A TypeScript caller can pass a get callback without a set callback and compiles successfully, then throws on construction. Passing value alongside both callbacks also compiles, but the initial value is ignored in favor of get. The documented storage modes are mutually exclusive and require their respective fields.
- evidence: read
- severity: low
- fix: packages/animator/src/elementTarget.ts
- size: design
- cause: independent optional fields for mutually exclusive storage modes
- confidence: sure

## Changing a color target's length can return a target removed by the change listener
- where: packages/animator/src/colorRegistry.ts:138 (target)
- scenario: Cancel a color tween so its colors stay painted, then request a target of a different length for the edited path. A registry subscriber that clears the obsolete override on notification runs after the new resting row is installed and removes it. The original request then looks up a removed row instead of returning a usable target.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorRegistry.ts
- size: function
- cause: synchronous notification can remove new slot before lookup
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

<!-- done: 10 findings, files read: 14 -->
