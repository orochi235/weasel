## Canceling all animations from the cycle's installation notification leaves the new cycle running
- where: packages/animator/src/colorCycle.ts:102 (cycleVertexColors)
- scenario: A color registry subscriber calls animator.cancelAll() when the new cycle appears, for example when a paint change triggers a stop action. The function override is already visible, but the cycle's keepAlive entry does not exist yet. The call returns and the cycle registers its keepAlive anyway, leaving the override and frame loop active after cancelAll.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorCycle.ts
- size: function
- cause: override published before cancellation is registered
- confidence: sure

## A color tween rejected during startup leaves an unused registry slot behind
- where: packages/animator/src/colorHelpers.ts:61 (tweenColors)
- scenario: A custom interpolator uses a palette lookup that throws at initial sampling. The helper has already allocated the node's color target and startOffsetTween samples the custom path before attaching it or registering any animation. If the caller catches the error and discards that node, the registry quietly keeps its row. Repeating this with new node IDs accumulates rows in a long-lived animator, and there is no animation for cancelAll to retire.
- evidence: read
- severity: low
- fix: packages/animator/src/colorHelpers.ts, packages/animator/src/colorRegistry.ts
- size: function
- cause: slot allocated before fallible startup without rollback
- confidence: sure

## Canceling a cycle can erase a separate tween's held colors
- where: packages/animator/src/colorCycle.ts:91 (cycleVertexColors)
- scenario: Start a cycle and a tween on the same channel, cancel the tween halfway, then cancel the cycle. The cycle calls clear, which drops the tween's resting row along with the function override. The held tween colors should reappear when the cycle is removed. The same problem makes cancelAll order-dependent: when the cycle was registered before the tween, the cycle clears while the target is still active and the tween's held colors survive. Reversing registration order drops them.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorCycle.ts, packages/animator/src/colorRegistry.ts
- size: function
- cause: cycle teardown uses a clear operation that also drops resting targets
- confidence: sure

## A function override with no base colors hides an otherwise paintable tween
- where: packages/animator/src/colorRegistry.ts:213 (ColorOverrideRegistry.resolve)
- scenario: A path has solid fill and no per-anchor fill array. Its fill target is animated with explicit per-anchor from and to arrays. Installing a cycle on the same channel masks that tween for the life of the cycle. The cycle cannot supply a value without base colors, but resolve still treats it as the underlying paint and returns undefined. The target's visible colors should continue painting when the override cannot apply.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorRegistry.ts
- size: line
- cause: configured override takes precedence even when it produces no paint
- confidence: sure

## A newly opened color hold is invisible to direct painters until a frame fills the table
- where: packages/animator/src/colorRegistry.ts:254 (paints)
- scenario: Open a fixed red hold on a fresh fill target and immediately resolve colors to render a preview. The hold is active and the target has a shown value, yet has, get and resolve all ignore it until a table show callback sets held during an animator frame. This differs from starting a tween on the same target, which can be painted before the next frame.
- evidence: read
- severity: low
- fix: packages/animator/src/colorRegistry.ts
- size: function
- cause: paint eligibility uses a frame-delayed activity snapshot
- confidence: sure

## A loop and a stagger can each wait for the other forever
- where: packages/animator/src/loop.ts:22 (refuseUnwaitable)
- scenario: A two-pass loop starts with a normal tween. On pass 1, return a stagger with a single immediate item whose factory returns the already-created outer loop handle, and wire the stagger's onDone to next. The stagger waits for the loop to retire and the loop waits for the stagger's onDone. Both stay active indefinitely because loop dependency checks only follow other loops and stagger dependency checks only follow staggers.
- evidence: read
- severity: medium
- fix: packages/animator/src/loop.ts, packages/animator/src/supervisor.ts, packages/animator/src/stagger.ts
- size: design
- cause: dependency checks use separate graphs for loops and staggers
- confidence: sure

## Synchronously completing passes can overflow the loop's call stack
- where: packages/animator/src/loop.ts:130 (createLoop)
- scenario: A repeating caller delegates each pass to an inner loop whose count is chosen from current data and can be zero. With count 0 and onDone wired to the outer next, the inner loop finishes inside the factory call. An outer loop with the default unbounded count can immediately recurse through empty passes until it throws RangeError, without yielding a frame or giving the caller a handle to cancel.
- evidence: read
- severity: medium
- fix: packages/animator/src/loop.ts
- size: function
- cause: synchronous completion recursively starts the next pass
- confidence: sure

## An animation started during the disposal sweep can remain active permanently
- where: packages/animator/src/createHostedAnimator.ts:49 (createHostedAnimator)
- scenario: A cancel watcher starts a color tween once during dispose. When the microtask cancels the tween and clears its held colors, a color-registry subscriber starts a separate one-shot tween in response to that clear. Its frame request occurs while sweeping is true and is discarded. The returned hosted animator ignores later ticks, so the second tween stays active indefinitely. This requires only one registry-triggered start and no recurring cancel watcher.
- evidence: read
- severity: medium
- fix: packages/animator/src/createHostedAnimator.ts
- size: function
- cause: sweep drops frame requests made during registry cleanup
- confidence: sure

## A structural styled element never receives ordinary CSS properties through its declared writer
- where: packages/animator/src/elementTarget.ts:83 (writeProperty)
- scenario: A host supplies a StyledElement adapter whose style.setProperty records inline styles in a map and whose animate returns a compatible handle. An element target with style returning opacity or transform never sends those properties or their removal to the map. The writer instead assigns undeclared fields to the adapter's style object. Custom properties do use the declared method.
- evidence: read
- severity: low
- fix: packages/animator/src/elementTarget.ts
- size: function
- cause: ordinary CSS writes assume undeclared CSSStyleDeclaration setters
- confidence: sure

## Named custom axes are unusable through typed numeric and array targets
- where: packages/animator/src/axisNames.ts:6 (AxisName)
- scenario: Create a number target with custom TargetAxes naming its single axis opacity, or a two-number array target with custom names x and y. The documented TargetAxes.names field accepts those names and the runtime axis resolver supports them, but target.axisIndexes(['opacity']) and a typed hold with axes: ['x'] are rejected by TypeScript because AxisName is always never for these value types. The declared names should be usable or the target types should reject the unsupported configuration.
- evidence: read
- severity: low
- fix: packages/animator/src/axisNames.ts, packages/animator/src/target.ts, packages/animator/src/targetTypes.ts
- size: design
- cause: named-axis types infer names from the value shape alone
- confidence: sure

## Animation error observers can run before other animations tick that frame
- where: packages/animator/src/animatorEvents.ts:48 (AnimatorEvent)
- scenario: A color tween's custom interpolator throws at mid-progress while a callback tween is also running. The color tween's voice fault is retired and its error event emitted before tickEach, despite the error event's documented delivery after the other ticks. An error listener that reads the callback tween's last emitted value sees the previous frame's value.
- evidence: read
- severity: low
- fix: packages/animator/src/animatorEvents.ts, packages/animator/src/engine/frame.ts
- size: function
- cause: voice faults and tick exceptions report at different frame stages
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

<!-- done: 11 findings, files read: 14 -->
