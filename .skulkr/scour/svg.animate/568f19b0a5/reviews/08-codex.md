## Node IDs containing .transform lose ordinary SVG animation tracks
- where: packages/svg/src/animate/plan.ts:164 (planClip)
- scenario: A path with id "icon.transform" and a sampled "icon.transform.opacity" track is rejected as a transform animation before target splitting, although the target names that path's opacity.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: function
- cause: transform pattern checked before resolving node ID
- confidence: sure

## Trim interpolation leaves a visible dash after its edges cross
- where: packages/svg/src/animate/trim.ts:178 (lowered)
- scenario: With start fixed at 0.5 and end moving linearly from 1 to 0, the trim should disappear halfway through. The lowered dash interpolates from 0.5 to 0 across the whole span and visibility stays visible throughout that span.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/trim.ts
- size: function
- cause: edge intersection missing from lowered key times
- confidence: sure

## Container shorthand accepts extra slash-separated fields
- where: packages/svg/src/container.ts:24 (containerLonghands)
- scenario: A root styled with "container: outer / size / garbage" becomes a size container named outer, so descendant container rules fire despite the invalid declaration.
- evidence: read
- severity: low
- fix: packages/svg/src/container.ts, packages/svg/src/shorthands.ts
- size: function
- cause: destructuring discards extra shorthand fields
- confidence: sure

## Important declarations inside keyframes override valid keys
- where: packages/svg/src/cssAnimation.ts:41 (stopsOf)
- scenario: A keyframe written as "from { opacity: 0; opacity: .8 !important }" imports .8 as its starting opacity. CSS ignores important keyframe declarations and starts at 0.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation.ts
- size: line
- cause: keyframe parsing ignores the importance flag
- confidence: sure

## Zero-duration CSS animations with forwards fill lose their final state
- where: packages/svg/src/cssAnimation.ts:196 (tracksOf)
- scenario: A fade with "animation: fade 0s 1s forwards" should apply its final opacity after one second. The importer drops the entire animation and the original opacity persists.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation.ts, packages/svg/src/cssKeys.ts
- size: function
- cause: zero duration rejected before fill and delay are applied
- confidence: sure

## View-box transform origins ignore the viewBox minimum coordinates
- where: packages/svg/src/cssTransformBox.ts:77 (viewBoxOf)
- scenario: A shape in viewBox="100 200 80 60" using transform-origin: 50% 50% turns around (40,30) instead of the viewBox center (140,230).
- evidence: read
- severity: medium
- fix: packages/svg/src/cssTransformBox.ts
- size: line
- cause: reference box origin forced to zero
- confidence: sure

## Image fill-box transforms fail with pixel units
- where: packages/svg/src/cssTransformBox.ts:60 (userBoxOf)
- scenario: An image with width="100px", height="50px", transform-box: fill-box and transform: translateX(50%) gets a NaN translation instead of moving 50 units. Static image geometry supports those lengths.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssTransformBox.ts
- size: function
- cause: Number conversion bypasses SVG geometry length resolution
- confidence: sure

## Rounded key offsets can merge SMIL frames that are milliseconds apart
- where: packages/svg/src/animate/smil.ts:72 (animateOf)
- scenario: In a 60-second clip, opacity keys at 0 and 2 ms both serialize to keyTime 0. A short fade at the start becomes an immediate jump.
- evidence: read
- severity: low
- fix: packages/svg/src/animate/smil.ts
- size: line
- cause: normalized offsets rounded to four decimals
- confidence: sure

## Invalid CSS cubic-bezier control points override a valid easing
- where: packages/svg/src/cssTiming.ts:58 (cssEasing)
- scenario: After animation-timing-function: linear, a declaration of cubic-bezier(2, 0, 1, 1) should be ignored because the first control point's x exceeds 1. The importer accepts it and discards the linear declaration.
- evidence: read
- severity: low
- fix: packages/svg/src/cssTiming.ts
- size: line
- cause: missing x-coordinate range validation
- confidence: sure

## CSS keyframes take the first repeated timing declaration
- where: packages/svg/src/cssAnimation.ts:41 (stopsOf)
- scenario: A from block with animation-timing-function: ease-in followed by animation-timing-function: linear eases its outgoing segment with ease-in instead of the final linear declaration.
- evidence: read
- severity: low
- fix: packages/svg/src/cssAnimation.ts
- size: function
- cause: first matching declaration wins
- confidence: sure

## Animation shorthand accepts three time components
- where: packages/svg/src/cssTiming.ts:104 (shorthandParts)
- scenario: After a valid declaration of animation: fade 1s, a rule declares animation: fade 1s 2s 3s. CSS ignores the second declaration entirely. The parser accepts it and starts the fade after 3s because the third time overwrites the delay.
- evidence: read
- severity: low
- fix: packages/svg/src/cssTiming.ts
- size: function
- cause: shorthand time assignment never checks for an existing delay
- confidence: sure

## Stroke draft conversion replaces the paint's existing opacity
- where: packages/svg/src/draftPaint.ts:47 (strokeDataFromSvg)
- scenario: A caller drafts a path whose solid stroke paint has opacity 0.5 and whose stroke has opacity 0.5. The draft uses 0.5 and draws twice as opaque as the SVG representation, where both factors apply.
- evidence: read
- severity: medium
- fix: packages/svg/src/draftPaint.ts
- size: line
- cause: stroke opacity replaces paint opacity
- confidence: likely

## Animated trim visibility overrides an authored visibility track
- where: packages/svg/src/animate/trim.ts:136 (visibilityKeys)
- scenario: A stroked path has a trim animation from empty to full and a sampled visibility track that holds it hidden. The generated visibility track is written later and shows the path when its trim opens.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/trim.ts, packages/svg/src/animate/plan.ts
- size: design
- cause: synthesized visibility competes with authored visibility
- confidence: sure

## Files read

packages/svg/src/__fixtures__/fixtures.ts
packages/svg/src/absoluteUnits.ts
packages/svg/src/alignedPathStroke.ts
packages/svg/src/alignedTextStroke.ts
packages/svg/src/animate/css.ts
packages/svg/src/animate/easing.ts
packages/svg/src/animate/index.ts
packages/svg/src/animate/keysThrough.ts
packages/svg/src/animate/plan.ts
packages/svg/src/animate/smil.ts
packages/svg/src/animate/trim.ts
packages/svg/src/animationTypes.ts
packages/svg/src/animations.ts
packages/svg/src/attributeValue.ts
packages/svg/src/attributes.ts
packages/svg/src/bakeTransforms.ts
packages/svg/src/bitmapHref.ts
packages/svg/src/booleanGroup.ts
packages/svg/src/cascade.ts
packages/svg/src/color.ts
packages/svg/src/commandLeaves.ts
packages/svg/src/condition.ts
packages/svg/src/conditional.ts
packages/svg/src/container.ts
packages/svg/src/coverage.ts
packages/svg/src/cssAnimation.ts
packages/svg/src/cssAnimationList.ts
packages/svg/src/cssGeometry.ts
packages/svg/src/cssKeys.ts
packages/svg/src/cssScan.ts
packages/svg/src/cssTiming.ts
packages/svg/src/cssTokens.ts
packages/svg/src/cssTransformBox.ts
packages/svg/src/cssTransformList.ts
packages/svg/src/cssTransformTrack.ts
packages/svg/src/cutStamp.ts
packages/svg/src/dashSwitch.ts
packages/svg/src/decorateXml.ts
packages/svg/src/documentSvg.ts
packages/svg/src/documentSvgNodes.ts
packages/svg/src/draftBounds.ts
packages/svg/src/draftFades.ts
packages/svg/src/draftLeaf.ts
packages/svg/src/draftPaint.ts
packages/svg/src/draftPose.ts
packages/svg/src/draftSceneMeta.ts
packages/svg/src/draftSpecs.ts

<!-- done: 13 findings, files read: 47 -->
