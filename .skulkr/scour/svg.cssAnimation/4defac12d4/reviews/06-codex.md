## Keyframe composition is treated as an animated property
- where: packages/svg/src/cssAnimation/cssKeyframes.ts:63 (stopsOf)
- scenario: A rect has `x="20"` and runs a linear animation with `from { x: 0px; animation-composition: add } to { x: 10px; animation-composition: add }`. The importer warns that the animation moves `animation-composition` and draws x from 0 to 10. The keyframes should add their values to underlying x, drawing it from 20 to 30.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssKeys.ts, packages/svg/src/cssAnimation/cssAnimation.ts
- size: design
- cause: Composition metadata is emitted as a property stop
- confidence: sure

## A delayed forwards-filled stroke appears before its delay
- where: packages/svg/src/cssAnimation/cssStack.ts:132 (aloneTracks)
- scenario: A rect with the default `stroke: none` runs `animation: ink 1s linear 1s forwards`, with explicit red and blue stroke keyframes at 0% and 100%. The importer cannot encode the underlying `none` as a color, so rest is null. Because the animation fills forwards, the importer creates an unwindowed sampled track that holds its first red key even before 1 s, when the rect should still have no stroke.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: A missing rest value only triggers windowing for finite visibility intervals
- confidence: sure

## Invalid function arguments can displace valid placement declarations
- where: packages/svg/src/cssAnimation/cssPlacementSyntax.ts:33 (computed)
- scenario: A rect has `style="transform: translateX(20px); transform: translateX(foo(10px))"`. The second declaration passes validation because its argument contains a parenthesis, then the transform reader cannot interpret it and draws the rect unmoved. CSS rejects the invalid second declaration, leaving the rect translated by 20 px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: A parenthesis stands in for validation of a numeric function
- confidence: sure

## Measuring nested fill boxes repeatedly walks the same descendants
- where: packages/svg/src/cssAnimation/cssUserBox.ts:67 (measureChild)
- scenario: A drawing has 25 nested groups, each with `transform-box: fill-box; transform-origin: center; transform: rotate(1deg)`, around one rect. Measuring a child computes its transform by measuring its subtree with a fresh budget, then measures the same subtree again with the original budget. The nested calls double the work per level, so the import can stall on a small drawing without any individual measurement exhausting its node budget.
- evidence: read
- severity: high
- fix: packages/svg/src/cssAnimation/cssGeometry.ts, packages/svg/src/cssAnimation/cssTransformBox.ts
- size: design
- cause: Recursive reference-box measurement uses independent budgets and repeats subtrees
- confidence: sure

## A referenced symbol cannot use its own fill box as a transform reference
- where: packages/svg/src/cssAnimation/cssUserBox.ts:85 (measure)
- scenario: A `<use>` references a symbol containing a 20 by 10 rect, and the symbol has `transform-box: fill-box; transform-origin: center; transform: rotate(90deg)`. The symbol's children draw, but its reference-box measurement returns null because symbols never enter the container branch. The import rotates the children around (0, 0) instead of (10, 5).
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Symbol children are traversed only when measuring the referencing use
- confidence: sure

## Inheriting a transform with an em length loses the transform
- where: packages/svg/src/cssAnimation/cssGeometry.ts:45 (givenTransform)
- scenario: A group has `font-size: 20px; transform: translateX(1em)` and its rect child has `transform: inherit`. The group translates 20 px. The child's inherited value reaches the CSS transform parser as `translateX(20)`, which it rejects, so the child misses its additional 20 px translation. The same path is used for an explicit `transform: inherit` keyframe.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/specified.ts
- size: function
- cause: The inheritance conversion emits bare user units into CSS transform syntax
- confidence: sure

## A hidden use can restart an otherwise unreachable animation in the clip
- where: packages/svg/src/cssAnimation/cssDisplayed.ts:15 (undisplayedAmong)
- scenario: An indefinitely animated rect sits inside `<g display="none">` and is referenced only by `<use href="#rect" display="none"/>`. A separate visible rect has a one-second animation. The reference set includes the hidden use's target, so the importer adds the hidden rect's endless track and the visible animation's clip becomes endless even though neither instance of the first rect can draw.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Use references are counted without checking whether their instances can draw
- confidence: sure

## A container's fill box silently omits text alongside paths
- where: packages/svg/src/cssAnimation/cssUserBox.ts:85 (measure)
- scenario: A group with `transform-box: fill-box; transform-origin: center; transform: rotate(90deg)` contains a small rect at the origin and visible text at x=100. The text is drawn by the importer, but measurement only records the rect's geometry and returns its box as the group's complete box. The group rotates around the rect's center with no warning that its reference box omitted the text.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: The measurement result does not distinguish a partial box from a complete one
- confidence: sure

## Files read

packages/svg/src/cssAnimation/cssAnimation.ts
packages/svg/src/cssAnimation/cssAnimationList.ts
packages/svg/src/cssAnimation/cssDisplayed.ts
packages/svg/src/cssAnimation/cssGeometry.ts
packages/svg/src/cssAnimation/cssKeyframes.ts
packages/svg/src/cssAnimation/cssKeys.ts
packages/svg/src/cssAnimation/cssPass.ts
packages/svg/src/cssAnimation/cssPathValue.ts
packages/svg/src/cssAnimation/cssPlacementSyntax.ts
packages/svg/src/cssAnimation/cssStack.ts
packages/svg/src/cssAnimation/cssTiming.ts
packages/svg/src/cssAnimation/cssTransformBox.ts
packages/svg/src/cssAnimation/cssTransformList.ts
packages/svg/src/cssAnimation/cssTransformTrack.ts
packages/svg/src/cssAnimation/cssUserBox.ts
<!-- done: 8 findings, files read: 15 -->
