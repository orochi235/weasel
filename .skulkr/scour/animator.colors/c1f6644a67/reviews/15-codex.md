## Canceling a cycle also clears a canceled tween's held colors
- where: packages/animator/src/colorCycle.ts:91 (cycleVertexColors)
- scenario: Start a vertex-color tween, cancel it to hold its current colors, then install a cycle on the same channel and cancel the cycle. The cycle removes its function by calling the registry's broader `clear`, which also drops the resting tween target. The previously held colors should show again when only the cycle override is removed.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorRegistry.ts
- size: function
- cause: cycle teardown clears both override layers
- confidence: sure

## A registry subscriber can cancel all animations during cycle setup and leave the cycle running
- where: packages/animator/src/colorCycle.ts:102 (cycleVertexColors)
- scenario: Subscribe to override changes and call `animator.cancelAll()` when a new cycle appears, for example when leaving a preview. The registry publishes the function synchronously before the cycle registers its keep-alive, so the cancellation misses it and the cycle subsequently starts requesting frames.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cycle is published before its cancellation entry exists
- confidence: sure

## A color function without base colors masks a working color target
- where: packages/animator/src/colorRegistry.ts:213 (ColorOverrideRegistry.resolve)
- scenario: Animate a path with `tweenVertexColors` using explicit arrays on a channel with no stored vertex colors, then install a function override on the channel, such as a cycle. The tween can supply colors by itself, but the function cannot run without a base and `resolve` returns undefined. An inapplicable function override should leave the animation's colors visible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: function override presence is mistaken for an effective underlay
- confidence: sure

## A loop loses control of a pass advanced before its child finishes
- where: packages/animator/src/loop.ts:114 (createLoop)
- scenario: Save pass 0's `next` for a skip control, as in the early-advance pattern in `loop.passes.test.ts`. Skip a long first tween to a second tween, then cancel the loop immediately. Only the second tween is canceled. The skipped pass stays live and can keep writing values and requesting frames after the loop has been stopped.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: advancing forgets the previous handle while it is still live
- confidence: sure

## A loop can form a circular wait with a stagger
- where: packages/animator/src/loop.ts:23 (refuseUnwaitable)
- scenario: On the first pass return a stagger whose delayed item returns the outer loop handle once assigned. The loop records the stagger as its child, but the stagger's cycle check only sees stagger edges. The stagger then waits for the loop while the loop waits for the stagger, and neither can finish. Pausing the loop also sends pause around the same cycle.
- evidence: read
- severity: medium
- fix: packages/animator/src/supervisor.ts, packages/animator/src/stagger.ts
- size: design
- cause: loop and stagger use separate wait graphs
- confidence: sure

## Canceling a loop inside its factory can cancel another animator's handle
- where: packages/animator/src/loop.ts:139 (createLoop)
- scenario: A pass delegates to a second animator and the second animator's start watcher cancels the loop by key before returning its handle. The loop calls cancel on the foreign handle before checking ownership. The same return value is rejected without canceling the foreign run when the loop is still active.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cancellation precedes ownership validation
- confidence: sure

## A second replacement can survive hosted animator disposal indefinitely
- where: packages/animator/src/createHostedAnimator.ts:49 (createHostedAnimator)
- scenario: A cancel watcher drives a finite queue of two replacement tweens. Dispose cancels the first animation and starts replacement A through the watcher. The microtask cancels A and its watcher starts B. B's request for cleanup is ignored because the sweep is in progress, and the disposed host never ticks or sweeps B again. The public disposal contract promises cancellation for animations started by its cancel notifications.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: reentrant frame requests are discarded during the only post-disposal sweep
- confidence: sure

## Element targets bypass the style writer required by their public type
- where: packages/animator/src/elementTarget.ts:83 (writeProperty)
- scenario: A structurally typed `StyledElement` forwards `style.setProperty` to its underlying element or a style store. Make a target with `style: value => ({ opacity: value })` and commit a new value. The target assigns a field on the wrapper and never invokes the declared writer, so the rendered opacity does not change. Custom properties do invoke the writer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ordinary CSS writes depend on undeclared CSSStyleDeclaration setters
- confidence: sure

## Compositor sampling can flatten a nonlinear element style into a constant
- where: packages/animator/src/elementTarget.ts:98 (createElementTarget)
- scenario: Create an element target with `style: t => ({ opacity: 4 * t * (1 - t) })` and run a linear tween from 0 to 1 with `compositor: 'auto'`. The handoff discards every interior sample because the numeric axis is linear, then converts only the endpoints to CSS. Both endpoint opacities are zero, so the browser renders zero throughout instead of showing the midpoint opacity of one.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/handoff/run.ts, packages/animator/src/engine/handoff/motion.ts
- size: function
- cause: keyframes are simplified before the style mapping
- confidence: sure

## End watchers run before other animations have ticked
- where: packages/animator/src/animatorEvents.ts:43 (AnimatorEvent)
- scenario: Register two callback tweens and watch the first one's end to read the second tween's latest onTick value. When the first finishes, its tick reports the end synchronously ahead of the second tick, so the watcher sees the previous frame's value despite the documented post-tick delivery.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/table.ts, packages/animator/src/engine/frame.ts
- size: design
- cause: reportEnd emits within the animation tick
- confidence: sure

## An element target can hand off CSS that appears only after the start and needs the main thread
- where: packages/animator/src/elementTarget.ts:98 (createElementTarget)
- scenario: A target's style returns only opacity at its committed start value, then adds `backgroundColor` for later values as a card fades in. A tween with `compositor: 'require'` passes the eligibility check against the committed value and hands the browser keyframes containing background color. The required-compositor mode should reject this run under the element target's documented property rule.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/handoff/eligible.ts, packages/animator/src/engine/handoff/run.ts, packages/animator/src/engine/handoff/start.ts
- size: function
- cause: eligibility checks the committed style rather than the styles the run produces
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
