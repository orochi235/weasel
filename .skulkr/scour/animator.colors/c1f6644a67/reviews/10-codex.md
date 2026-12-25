## A cycle replaced during its installation keeps requesting frames
- where: packages/animator/src/colorCycle.ts:80 (cycleVertexColors)
- scenario: A registry subscriber clears the stroke override as soon as a cycle is installed. The notification runs before the cycle subscribes, so the override disappears but the cycle still registers a keep-alive. With no more registry changes the animator keeps requesting frames until explicitly canceled.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: ownership changes can occur before subscription
- confidence: sure

## Element target options admit incomplete storage configurations
- where: packages/animator/src/elementTarget.ts:34 (ElementTargetOptions)
- scenario: A typed call supplies an element, style mapper and getter for externally stored opacity but omits the setter. The call compiles and throws during construction. The options should require either an initial value or a getter/setter pair.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: independent optional storage fields
- confidence: sure

## Canceling a loop from a child start event leaves the child running
- where: packages/animator/src/loop.ts:110 (createLoop)
- scenario: A watcher responds to the first tween's start event by calling `cancelKey('pulse')` for the parent tween loop. The loop's cancellation callback sees `current === null`. Once registration returns, the canceled loop skips assigning the child, leaving that tween active and still invoking its tick callback.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: child registration can reenter cancellation before ownership is recorded
- confidence: sure

## Stagger interpolators receive individual colors instead of complete arrays
- where: packages/animator/src/colorHelpers.ts:205 (staggerVertexColors)
- scenario: A custom color interpolator uses the anchor index to choose a color space, using RGB for the first anchor and OKLab for the remaining anchors. It works with a two-anchor tween. On a stagger, the same interpolator receives two four-component slices on every call, so both anchors take the first anchor's RGB branch. The stagger options expose the same ColorInterpolate contract, which describes flat arrays and gives callers no way to recover the anchor index.
- evidence: read
- severity: low
- fix: packages/animator/src/colorInterpolate.ts
- size: design
- cause: whole-array and per-anchor callbacks share one contract
- confidence: sure

## Deferred disposal cancellation leaves a color override painted
- where: packages/animator/src/createHostedAnimator.ts:49 (createHostedAnimator)
- scenario: A cancel watcher starts a replacement vertex-color tween as the host is disposed, such as a hover controller restoring its base colors. The synchronous registry clear skips the replacement's active target. The deferred sweep cancels the replacement with the default commit behavior, leaving its committed override in the disposed animator. Reading or reusing the registry still sees stale paint after disposal.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: deferred cancellation does not clear paint after targets stop
- confidence: sure

## Clearing a channel can delete a subscriber's replacement override
- where: packages/animator/src/colorRegistry.ts:70 (ColorOverrideRegistry.clear)
- scenario: A painted, resting target and a static override coexist on the same channel. A subscriber responds to the clear notification by installing a replacement for the current theme. Releasing the resting target notifies the subscriber while the old static override still exists, then the outer clear retrieves and deletes the newly installed override. Listeners should see the channel cleared before their update runs.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: intermediate notification before clear completes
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

<!-- done: 6 findings, files read: 14 -->
