## Stagger calls a custom interpolator repeatedly at the same clamped progress
- where: packages/animator/src/colorHelpers.ts:215 (staggerVertexColors)
- scenario: Stagger several anchors with easeOutBack and a custom interpolator. On a frame where two anchors have different easing overshoots, each overshoot is a separate cache key, but resolveInterpolator passes 1 to both calls. The custom interpolator contract promises one call per distinct progress in the frame.
- evidence: read
- severity: low
- fix: packages/animator/src/colorInterpolate.ts
- size: line
- cause: cache keyed before progress clamping
- confidence: sure

## Canceling a cycle also discards a separately canceled color tween
- where: packages/animator/src/colorCycle.ts:90 (cycleVertexColors)
- scenario: Install a fill cycle, start a color tween on the same fill, and cancel the tween midway. Cancel the cycle afterward. The cycle calls registry.clear, which removes the resting tween slot as well as the cycle override. The cycle handle promises to remove its own override, and the tween's held color should be available when that override goes away.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorRegistry.ts
- size: function
- cause: cycle teardown uses a two-layer clear
- confidence: sure

## A registry subscriber can cancel everything while a cycle installs and leave the cycle running
- where: packages/animator/src/colorCycle.ts:102 (cycleVertexColors)
- scenario: A subscriber reacts to the installed override by calling animator.cancelAll, for example during host shutdown. The override is already visible, but the cycle has no keep-alive entry yet. cancelAll returns and the helper registers its keep-alive afterward, leaving the cycle painted and the host requesting frames.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: override published before lifetime registration
- confidence: sure

## A function override that cannot paint hides an otherwise usable animated fill
- where: packages/animator/src/colorRegistry.ts:216 (resolve)
- scenario: Install a fill cycle on a node without base vertex colors, then start a fill tween with four floats per anchor. PathLayer calls resolve with undefined base. apply returns undefined, and resolve returns it even though the active slot has the complete animated colors it would return without the cycle. The fill tween never appears.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inactive underlay takes precedence over animated slot
- confidence: sure

## An empty nested loop can overflow the stack of its parent loop
- where: packages/animator/src/loop.ts:130 (createLoop)
- scenario: The factory returns animator.loop with count 0 and onDone set to next, as can happen when repeating a section with no items. The child finishes during construction, and next recursively enters the parent's next factory before construction returns. An unbounded outer loop or a large finite count throws a stack overflow instead of yielding between passes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synchronous advancement recurses before factory returns
- confidence: sure

## A loop that advances during its factory leaves the superseded child running
- where: packages/animator/src/loop.ts:136 (createLoop)
- scenario: Use the pattern in loop.test.ts where pass 0 starts a tween, calls next, and returns the first tween. Cancel the parent after pass 1 starts. Only pass 1 cancels. Pass 0 keeps producing ticks, or keeps the animator active indefinitely if its duration is Infinity.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: advanced factory result discarded without teardown
- confidence: sure

## Hosted disposal can leave an animation started by the trim-clear notification running
- where: packages/animator/src/createHostedAnimator.ts:49 (createHostedAnimator)
- scenario: Dispose, then commit a trim override before the queued sweep. A trim subscriber starts a color tween once when that trim disappears. The sweep has already canceled active animations and cleared colors when trim clear notifies. The tween's frame request hits the sweeping guard, and the disposed host never ticks, so the new tween and its paint stay indefinitely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sweep suppresses requests for work created during cleanup
- confidence: sure

## End listeners run before later animations tick in the same frame
- where: packages/animator/src/animatorEvents.ts:42 (AnimatorEvent)
- scenario: Register two tweens that end on the same frame. The first tween calls reportEnd from inside its tick, and reportEnd emits synchronously. A watcher handling the first end sees state from before the second tween's final onTick, although the event contract says every animation has ticked before delivery.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/table.ts, packages/animator/src/engine/frame.ts
- size: design
- cause: end notification emitted inside the animation tick
- confidence: sure

## Vertex colors from an old anchor count mask the edited path's colors
- where: packages/animator/src/colorRegistry.ts:211 (resolve)
- scenario: Cancel a vertex-color tween on a two-anchor path, then add a third anchor and give the edited path a 12-channel base palette. resolve still returns the canceled tween's eight channels. PathLayer rejects that result and paints without vertex colors, even though it received a valid palette for the edited path.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: slot length unchecked when replacing the base
- confidence: sure

## An element target rejects a defined held-value option whose value is undefined
- where: packages/animator/src/elementTarget.ts:111 (createElementTarget)
- scenario: Use T = number | undefined, mapping undefined to an automatic/default opacity with custom axes and a corresponding style function. The held options accept value: undefined and provide everything needed to display the initial value. Construction throws as if the value field were omitted, while the get/set variant accepts the same initial value.
- evidence: read
- severity: low
- fix:
- size: line
- cause: value presence inferred from its contents
- confidence: sure

## A color tween that fails to start retains an unused target row
- where: packages/animator/src/colorHelpers.ts:61 (tweenColors)
- scenario: A caller starts tweens for successive node IDs using the same custom color blender, which throws at progress zero when its palette resource is unavailable. Each failed call creates a row before animator.tween reads the interpolator. No handle or completion callback exists to release the unpainted row, so the registry keeps allocating rows for failed starts until externally cleared.
- evidence: read
- severity: low
- fix: packages/animator/src/colorRegistry.ts
- size: function
- cause: slot allocated without rollback on failed start
- confidence: sure

## A spring cannot replace a color animation after the path's anchor count changes
- where: packages/animator/src/colorHelpers.ts:128 (springVertexColors)
- scenario: While a two-anchor fill tween runs, add an anchor, then call springVertexColors with valid three-anchor from and to palettes on the same node and channel. The helper promises to interrupt the previous animation, but the registry throws on the length mismatch before animator.spring can claim the key. The previous tween keeps running against the old topology.
- evidence: read
- severity: medium
- fix: packages/animator/src/colorRegistry.ts
- size: function
- cause: target lookup precedes interruption across shape changes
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

<!-- done: 12 findings, files read: 14 -->
