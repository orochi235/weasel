## Trim end crossings start drawing before the edges meet
- where: packages/svg/src/animate/trim.ts:172 (lowered)
- scenario: Hold the start at 0.5 and animate the end linearly from 0.25 to 0.75. The lowered dash grows from zero immediately, while the intended span stays empty through the midpoint.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: clamping only at key times
- confidence: sure

## CSS export exposes round caps just before a trim opens
- where: packages/svg/src/animate/css.ts:63 (framesOf)
- scenario: Hold an empty trim until a keyed jump opens it. The generated visibility segment uses linear timing. CSS interpolates hidden to visible as visible throughout the open interval, exposing the zero-length dash's round caps before the trim opens.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: continuous timing on a discrete visibility track
- confidence: sure

## Export drops the contribution of keys after the clip duration
- where: packages/svg/src/animate/plan.ts:187 (planClip)
- scenario: Export a one-second clip with opacity keys 0 at 0 ms and 1 at 2000 ms. The exporter writes a constant 0, though sampling the clip over its one-second pass reaches 0.5.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: filtering instead of clipping the interpolated span
- confidence: sure

## Important keyframe declarations override usable animation values
- where: packages/svg/src/cssAnimation.ts:43 (stopsOf)
- scenario: Give a keyframe opacity .2 followed by opacity .8 !important. CSS ignores the important declaration inside keyframes, while the import replaces .2 with .8.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: keyframe declarations ignore importance flags
- confidence: sure

## Zero-duration animations with forwards fill disappear
- where: packages/svg/src/cssAnimation.ts:196 (tracksOf)
- scenario: Import an SVG with animation-duration: 0s and animation-fill-mode: forwards whose final key changes opacity. CSS applies final opacity after the delay, but import returns no track.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssKeys.ts
- size: function
- cause: early return for instantaneous animations
- confidence: sure

## A timing keyword used as the animation name overwrites the easing
- where: packages/svg/src/cssTiming.ts:109 (shorthandParts)
- scenario: A rule uses animation: 1s linear ease and defines @keyframes ease. The second timing keyword is the name since linear already fills the timing slot. Import overwrites linear and leaves the name at none.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: shorthand timing slot can be assigned twice
- confidence: sure

## Image transform origins cannot use dimension attributes with units
- where: packages/svg/src/cssTransformBox.ts:60 (userBoxOf)
- scenario: An image declares width="100px" and height="80px" and rotates with transform-box: fill-box and transform-origin: center. Number conversion makes the dimensions NaN and the resulting rotation matrix gets NaN translations instead of rotating about (50, 40).
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: numeric coercion bypasses SVG length resolution
- confidence: sure

## CSS keyframes with quoted braces are split at the brace
- where: packages/svg/src/cssAnimation.ts:39 (stopsOf)
- scenario: Put a quoted font-family containing a brace in a keyframe alongside an opacity declaration. The brace-matching regex loses the block or takes part of its value as a selector, dropping the valid opacity stop.
- evidence: read
- severity: low
- fix: packages/svg/src/cssTokens.ts
- size: function
- cause: keyframe block parsing ignores string tokens
- confidence: sure

## Invalid animation easing masks the preceding valid easing
- where: packages/svg/src/cssTiming.ts:59 (cssEasing)
- scenario: Set animation-timing-function: linear followed by cubic-bezier(2,0,1,1). CSS rejects the latter because its first x coordinate is outside [0,1], leaving linear in effect. Import accepts the invalid bezier and replaces linear.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: bezier validation checks finiteness alone
- confidence: sure

## Paused CSS animations import as running clips
- where: packages/svg/src/cssAnimationList.ts:25 (animationsOf)
- scenario: Import a two-second opacity animation with animation-play-state: paused and a negative one-second delay. CSS freezes it at the one-second sample. The shorthand and cascade retain the play-state, but the extracted animation drops it and the clip advances.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssTiming.ts, packages/svg/src/cssAnimation.ts
- size: design
- cause: play-state omitted from the animation record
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

<!-- done: 10 findings, files read: 47 -->
