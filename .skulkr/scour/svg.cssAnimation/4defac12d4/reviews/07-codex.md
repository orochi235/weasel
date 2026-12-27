## Keyframe-level composition is treated as an unsupported animated property
- where: packages/svg/src/cssAnimation/cssKeyframes.ts:64 (stopsOf)
- scenario: On a rect with `transform: translateX(20px)`, a keyframe with `animation-composition: add; transform: translateX(10px)` should compose to 30px at that stop. The composition declaration becomes a separate property track candidate and is rejected as a string, while the transform uses the animation-level default of replace and lands at 10px.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssAnimation.ts, packages/svg/src/cssAnimation/cssKeys.ts
- size: design
- cause: composition stored as a property instead of stop metadata
- confidence: sure

## Invalid transform arguments can suppress a valid earlier transform
- where: packages/svg/src/cssAnimation/cssPlacementSyntax.ts:33 (computed)
- scenario: `transform: translateX(20px); transform: translateX(bogus(1px))` should keep the 20px translation. The grammar accepts the second argument because it contains a parenthesis. It wins the cascade, then the transform reader rejects it and draws the shape at the identity.
- evidence: read
- severity: medium
- size: function
- cause: function-looking arguments are accepted without checking the function or the surrounding tokens
- confidence: sure

## An invalid CSS path string replaces valid path geometry
- where: packages/svg/src/cssAnimation/cssPathValue.ts:15 (pathDataOfCss)
- scenario: `d: path("M0 0H20V20Z"); d: path("M0 0H")` should retain the first declaration because the second path string has an incomplete command. The second declaration wins and its malformed data is passed to the static SVG path reader. The same declaration order in a keyframe loses the valid stop value.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssPlacementSyntax.ts
- size: function
- cause: path function validation checks string token shape only
- confidence: sure

## A fill-box transform attribute has different origins in the static and animated readers
- where: packages/svg/src/cssAnimation/cssGeometry.ts:64 (transformOf)
- scenario: A rect at x=20 with `transform="scale(2)"` and `transform-box: fill-box` is drawn with its left edge at x=40 by the static fast path. Add a transform animation with only a `to` keyframe and the synthesized start uses the same scale about the fill-box origin, putting that edge at x=20. The static transform and synthesized underlying key should agree.
- evidence: read
- severity: medium
- size: line
- cause: transform attribute fast path ignores the selected reference box
- confidence: sure

## A hidden use reference keeps an otherwise hidden animation alive
- where: packages/svg/src/cssAnimation/cssDisplayed.ts:15 (undisplayedAmong)
- scenario: Put a rect with an infinite opacity animation and a `<use href="#r"/>` referring to it inside the same `<g display="none">`. The hidden use adds the rect to the reference exception. The clip gets an infinite opacity track even though neither the original nor any copy is drawn.
- evidence: read
- severity: medium
- size: design
- cause: reference exception considers all uses irrespective of whether they can draw
- confidence: sure

## Reversing a linear easing jump selects the wrong value at the jump
- where: packages/svg/src/cssAnimation/cssTiming.ts:216 (reversedEasing)
- scenario: Reverse an opacity animation from 0 to 1 with `linear(0, 0 50%, 1 50%, 1)`. At exactly the midpoint the original easing chooses the last output at 50%, which is 1. With the breakpoint list reversed, the last output in playback order corresponds to the original easing's first output at 50%. A clip seek to the midpoint shows 0.
- evidence: read
- severity: low
- fix: packages/svg/src/cssAnimation/cssPass.ts
- size: function
- cause: reversing a breakpoint list reverses the tie-breaking order at a jump
- confidence: likely

## Measuring a transform reference box bypasses the SVG nesting limit
- where: packages/svg/src/cssAnimation/cssUserBox.ts:72 (measureChildren)
- scenario: Put a rect below more than 512 nested groups under a group with `transform-box: fill-box; transform: scale(2)`. The drawing walk cuts off the deeply nested rect, but box measurement walks through the same groups and includes it. With a sufficiently deep tree reference-box measurement can exhaust the call stack below its 100,000-element budget.
- evidence: read
- severity: medium
- size: function
- cause: reference-box traversal has a visit budget but skips the drawing depth limit
- confidence: sure

## A valid auto animation duration leaves an earlier duration active
- where: packages/svg/src/cssAnimation/cssTiming.ts:155 (READERS)
- scenario: In a document-timeline animation, `animation: fade 2s linear; animation-duration: auto` has zero effective duration. The duration longhand rejects `auto` and the importer plays the older two-second fade.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssAnimationList.ts
- size: function
- cause: animation-duration reader accepts only explicit times
- confidence: sure

## Relative font sizes disappear from CSS animation tracks
- where: packages/svg/src/cssAnimation/cssAnimation.ts:59 (valuesMoved)
- scenario: A text element with a 20px parent font and keyframes from `font-size: 100%` to `font-size: 150%` should produce a 20px-to-30px track. The importer passes both percentages to the SMIL number reader, which rejects them and causes the entire font-size track to be dropped. The static font-size reader already resolves the same percentages.
- evidence: read
- severity: medium
- size: function
- cause: font-size keyframes bypass CSS font-size computation
- confidence: sure

## An unselected switch branch can make the imported clip infinite
- where: packages/svg/src/cssAnimation/cssAnimation.ts:178 (readCssAnimations)
- scenario: Use a switch with a supported unconditional rect first and an unconditional rect with an infinite opacity animation second. The renderer selects the first rect, but the animation reader visits both and emits an infinite track for the second rect. An SVG with no visible animation consequently gets a looping clip.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssDisplayed.ts
- size: design
- cause: animation traversal does not use conditional drawing selection
- confidence: sure

## Stroke-box measurement scales non-scaling strokes on transformed children
- where: packages/svg/src/cssAnimation/cssUserBox.ts:50 (measureShape)
- scenario: A group with `transform-box: stroke-box` contains a rect with a 4px stroke, `vector-effect="non-scaling-stroke"`, and `transform="scale(2)"`. The measurement outlines the stroke before scaling the outline, so the group gets an 8px stroke contribution and percentage origins or translations use the wrong box.
- evidence: read
- severity: medium
- size: function
- cause: reference-box measurement always transforms a local-space stroke outline
- confidence: sure

## Decomposed matrix animations can take the long rotation between adjacent orientations
- where: packages/svg/src/cssAnimation/cssTransformTrack.ts:58 (transformValuesOf)
- scenario: Animate between two explicit matrix values for rotations of +170° and −170°. The encoded angles lerp through 0°, so the midpoint is upright. CSS's decomposed matrix interpolation adjusts angles more than 180° apart, which makes the midpoint a half-turn.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssTransformList.ts
- size: function
- cause: matrix endpoints are encoded independently without pairwise rotation alignment
- confidence: likely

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
