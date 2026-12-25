## A color cycle can keep requesting frames after its override is replaced during installation
- where: packages/animator/src/colorCycle.ts:80 (cycleVertexColors)
- scenario: A registry subscriber replaces a newly installed function override with a static color. The replacement happens synchronously inside set, before the cycle subscribes. The cycle then acquires a keep-alive and keeps requesting frames until a later registry notification or explicit cancellation, although replacing its override is documented to end it.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorCycle.ts
- size: function
- cause: ownership check installed after synchronous notification
- confidence: sure

## Element target options accept incomplete value sources that throw on construction
- where: packages/animator/src/elementTarget.ts:39 (ElementTargetOptions)
- scenario: A caller supplies element, style and get, and omits set, or omits all three value-source fields. Both calls typecheck and throw immediately. The options should require either a value or paired accessors.
- evidence: read
- severity: low
- fix: packages/animator/src/elementTarget.ts
- size: design
- cause: independent optional value-source fields
- confidence: sure

## Canceling a loop from its child's start event leaves the child running
- where: packages/animator/src/loop.ts:104 (createLoop)
- scenario: Start a keyed tween loop and use animator.watch to cancel the loop's key on its first tween start. The supervisor's cancel callback sees current as null because the tween call has yet to return. Once it returns, tracked() is true because canceled is true, so the tween runs independently and still calls onTick.
- evidence: read
- severity: medium
- fix: packages/animator/src/loop.ts
- size: function
- cause: child registration can cancel its parent before the child handle is captured
- confidence: sure

## Clearing a color target inside a function override can throw during paint
- where: packages/animator/src/colorRegistry.ts:200 (ColorOverrideRegistry.resolve)
- scenario: A caller commits colors through a bare registry target, then installs a same-length function override that calls release for that node and channel when a view mode changes. The release removes the resting row. Resolve still uses the captured painted slot and asks the table for its removed row, which throws instead of returning the override's colors.
- evidence: read
- severity: low
- fix: packages/animator/src/colorRegistry.ts
- size: line
- cause: slot captured across a caller callback
- confidence: sure

## Staggered colors pass overshoot to interpolators that accept only normalized progress
- where: packages/animator/src/colorHelpers.ts:204 (staggerVertexColors)
- scenario: Use easeOutBack and a custom interpolator that selects a sample from a 256-entry lookup using Math.round(t * 255). Near 80% of an anchor's duration, easing returns more than 1 and the interpolator reads outside the lookup even though ColorInterpolate promises progress in 0..1.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorHelpers.ts, packages/animator/src/colorInterpolate.ts
- size: function
- cause: local progress clamped before an overshooting easing
- confidence: sure

## Element targets leave old inline properties behind when the style mapping changes keys
- where: packages/animator/src/elementTarget.ts:67 (writeStyle)
- scenario: Animate a value with a style mapping that includes a transform while the value is positive and returns an empty style at rest. The target reaches rest but the element keeps its last nonzero inline transform. The mapping for the current value should release properties that the target previously wrote and has since dropped.
- evidence: read
- severity: medium
- fix: packages/animator/src/elementTarget.ts
- size: function
- cause: writes track only the current set of style keys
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
