## Keyframe-local composition is discarded for the properties it should compose
- where: packages/svg/src/cssAnimation/cssKeyframes.ts:62 (stopsOf)
- scenario: A rect with opacity .2 runs a linear animation whose from and to blocks both declare animation-composition: add and opacity .1 and .3 respectively. The opacity track uses replace and runs from .1 to .3 instead of .3 to .5. The composition declaration becomes a separate unsupported property.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssKeys.ts, packages/svg/src/cssAnimation/cssAnimation.ts, packages/svg/src/cssAnimation/cssStack.ts
- size: design
- cause: keyframe composition omitted from stop metadata
- confidence: sure

## A one-sided stroke animation loses its implicit none endpoint
- where: packages/svg/src/cssAnimation/cssAnimation.ts:65 (valuesMoved)
- scenario: A rect with no stroke runs `@keyframes outline { to { stroke: red } }` for 1s linear. The base stroke is none, which the color reader returns as null, so the importer emits red as its sole key at 1s inside a window that closes at 1s. The stroke never appears during the run. CSS switches from none to red halfway through.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil/attributeValue.ts, packages/svg/src/smil/dashSwitch.ts, packages/svg/src/binder/
- size: design
- cause: unrepresentable base paint removed from the stop list
- confidence: sure

## Keyframe timing-function initial uses the animation's easing
- where: packages/svg/src/cssAnimation/cssKeyframes.ts:60 (stopsOf)
- scenario: An opacity animation declares linear on the element and animation-timing-function: initial in its from block. Initial is accepted as a CSS-wide keyword but cssEasing returns null for it, and the segment runs linear. The initial timing function is ease.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssPass.ts, packages/svg/src/cssAnimation/cssAnimation.ts
- size: function
- cause: CSS-wide easing values share the unspecified sentinel
- confidence: sure

## Nested fill-box transforms repeatedly measure the same descendants
- where: packages/svg/src/cssAnimation/cssUserBox.ts:68 (measureChild)
- scenario: Import 25 nested groups with `transform-box: fill-box; transform-origin: center; transform: rotate(1deg)` around a rect. Measuring a group asks for each child's transform, which starts a fresh measurement of that child's entire subtree, then the outer walk traverses it again. Each nested measurement gets its own 100,000-element budget, so this small document can stall import despite the budget.
- evidence: read
- severity: high
- fix: packages/svg/src/cssAnimation/cssGeometry.ts, packages/svg/src/cssAnimation/cssTransformBox.ts
- size: design
- cause: recursively repeated measurements with independent work budgets
- confidence: sure

## Invalid transform arguments can override a valid earlier transform
- where: packages/svg/src/cssAnimation/cssPlacementSyntax.ts:33 (computed)
- scenario: A rect declares `transform: translateX(20px); transform: translateX(rgb(0,0,0))`. CSS rejects the color in a length slot and keeps the 20px translation. The placement validator accepts any argument containing an opening parenthesis, so the invalid declaration wins and transformOf draws the rect unmoved.
- evidence: read
- severity: medium
- size: function
- cause: arbitrary functions accepted as numeric expressions
- confidence: sure

## A quoted animation name changes when shorthand whitespace is normalized
- where: packages/svg/src/cssAnimation/cssTiming.ts:129 (shorthandParts)
- scenario: A stylesheet defines `@keyframes "fade\\9 in"` and uses the same name with an actual tab between fade and in in the animation shorthand. CSS decodes both to the same name, but the shorthand replaces the tab inside the string with a space, so its animation cannot find the rule.
- evidence: read
- severity: low
- size: function
- cause: whitespace normalized inside string tokens
- confidence: sure

## Dash animations on the same element can emit incompatible key shapes for one target
- where: packages/svg/src/cssAnimation/cssAnimation.ts:89 (valuesMoved)
- scenario: A path with a solid stroke runs two dash animations in sequence, one with two-entry dash patterns and one with four-entry patterns. Each animation normalizes only its own stops. The binder sizes the shared dash target to four entries using the longest key, then the animator rejects the first animation's two-entry keys as the wrong target shape.
- evidence: read
- severity: high
- fix: packages/svg/src/cssAnimation/cssStack.ts, packages/svg/src/binder/smilPaints.ts
- size: design
- cause: dash normalization is local to each animation
- confidence: sure

## A hidden use still makes a hidden source animation run
- where: packages/svg/src/cssAnimation/cssDisplayed.ts:15 (undisplayedAmong)
- scenario: A hidden group contains a rect with an infinite opacity animation, and the only use of the rect is itself display:none. The use still puts the rect in the exemption set. The scene draws neither the source nor its copy, but the rect still contributes an endless track that prevents an otherwise finite clip from ending.
- evidence: read
- severity: medium
- size: function
- cause: reference reachability ignores whether the use is displayed
- confidence: sure

## Color keyframes fade straight RGB instead of premultiplied RGB
- where: packages/svg/src/cssAnimation/cssAnimation.ts:96 (valuesMoved)
- scenario: A rect animates its fill from transparent to red over 1s linear. The imported numeric RGBA channels reach [.5, 0, 0, .5] halfway through, so the result is half-transparent dark red. CSS interpolates premultiplied channels and produces full red at half alpha.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssPass.ts, packages/svg/src/binder/smilPaints.ts
- size: design
- cause: straight color channels use the generic array lerp
- confidence: sure

## Percentage transform stops are resolved at the source viewport for use instances
- where: packages/svg/src/cssAnimation/cssAnimation.ts:101 (transformMoved)
- scenario: A rect in defs in a 400-unit root viewport ends its animation at translateX(100%). A use of it sits inside a nested SVG with a 100-unit viewport. The rect's track resolves the stop as 400 during the source-tree scan and reuses it for the instance. The instance's own view-box reference should yield a 100-unit translation.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssTransformBox.ts, packages/svg/src/binder/smilTransforms.ts
- size: design
- cause: viewport-dependent values are baked before instances are expanded
- confidence: likely

## A later replace animation takes its missing endpoint from the static style
- where: packages/svg/src/cssAnimation/cssAnimation.ts:65 (valuesMoved)
- scenario: A rect with opacity .8 runs two 1s linear animations, first one that sets opacity .2 at both endpoints and then one with only `to { opacity: .6 }`. The later layer's implicit starting point should draw from the preceding effect, giving .2 at the start and .4 halfway through. The importer inserts .8 at the start and covers the earlier layer, giving .7 halfway through.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssStack.ts, packages/svg/src/cssAnimation/cssKeys.ts
- size: design
- cause: implicit endpoints are resolved before effect stacking
- confidence: sure

## Valid calculated durations are rejected and an earlier duration wins
- where: packages/svg/src/cssAnimation/cssTiming.ts:44 (cssTime)
- scenario: An element has `animation: fade 1s linear both; animation-duration: calc(1s + 1s)`. CSS runs the fade over 2s. The longhand validator rejects the function because cssTime accepts only a literal dimension, so the importer keeps the shorthand's 1s duration.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssAnimationList.ts
- size: function
- cause: valid math functions are treated as invalid declarations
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

<!-- done: 12 findings, files read: 15 -->
