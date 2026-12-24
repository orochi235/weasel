## A trim whose edges cross starts drawing before they cross
- where: packages/svg/src/animate/trim.ts:163 (timesOf)
- scenario: Animate trim.start linearly from 0.75 to 0.25 with trim.end fixed at 0.5. Only the endpoint times are kept, so dash length interpolates from 0 to 0.25 across the whole span. The stroke should stay hidden until the midpoint and then grow.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: clamp applied at keys without splitting at the crossing
- confidence: sure

## A trim that becomes empty also hides the path's fill
- where: packages/svg/src/animate/trim.ts:122 (visibilityKeys)
- scenario: Animate the trim end of a filled, stroked path from 1 to 0. The generated visibility track hides the entire element at the end, removing the fill together with the stroke. Trimming only affects the stroke.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: design
- cause: stroke visibility implemented as element visibility
- confidence: sure

## Dotted node ids containing transform are mistaken for transform tracks
- where: packages/svg/src/animate/plan.ts:149 (planClip)
- scenario: A path with id logo.transform and a sampled logo.transform.opacity track triggers the transform warning and loses the opacity animation. Dots are supported in node ids and opacity is a supported property.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: transform detection precedes target resolution
- confidence: sure

## Language fallback matches in the wrong direction
- where: packages/svg/src/conditional.ts:27 (conditionsHold)
- scenario: A viewer configured for en-US opens a switch with systemLanguage="en" on the English child. The prefix test rejects it and chooses the fallback. The authored language range en should match en-US.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: language range and user tag reversed
- confidence: sure

## A delayed replacement erases the animation underneath throughout the clip
- where: packages/svg/src/cssAnimation.ts:235 (readCssAnimations)
- scenario: Two opacity animations are listed, one running from 0 to 4s and a later replacement running from 1 to 2s with fill none. The importer drops the first track outright, so opacity shows the element's static value outside 1–2s instead of the first animation.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: replacement resolved per property without active intervals
- confidence: sure

## Important declarations inside keyframes override valid declarations
- where: packages/svg/src/cssAnimation.ts:48 (stopsOf)
- scenario: A keyframe contains opacity: .3 followed by opacity: .8 !important. CSS ignores the important declaration in a keyframe. The importer puts .8 at the offset.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: keyframe reader ignores declaration importance
- confidence: sure

## A zero-duration animation with forwards fill loses its final value
- where: packages/svg/src/cssAnimation.ts:196 (tracksOf)
- scenario: Import animation: fade 0s 1s forwards with opacity 1 at from, 0 at to and base opacity 1. The browser switches to 0 after the delay. The importer drops the animation entirely.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssKeys.ts
- size: function
- cause: duration check discards instantaneous filled effects
- confidence: sure

## Malformed animation shorthands can replace valid animations
- where: packages/svg/src/cssTiming.ts:96 (shorthandParts)
- scenario: After animation: fade 1s, write animation: wobble typo 2s. CSS ignores the second shorthand because it has two names. The importer silently overwrites wobble with typo and discards the valid fade.
- evidence: read
- severity: medium
- fix: packages/svg/src/shorthands.ts
- size: function
- cause: shorthand slots can be overwritten instead of rejecting the item
- confidence: sure


## A paused CSS animation starts playing on import
- where: packages/svg/src/cssAnimationList.ts:24 (animationsOf)
- scenario: Import a spinner with animation-play-state: paused and a negative delay of half a rotation. The browser holds the initial half-turn, while the importer starts a running clip from that phase.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation.ts, packages/svg/src/cssTiming.ts
- size: function
- cause: play state is parsed by the cascade but dropped from animation records
- confidence: sure

## View-box origins ignore a nonzero viewBox minimum
- where: packages/svg/src/cssTransformBox.ts:77 (viewBoxOf)
- scenario: In an SVG with viewBox="100 200 300 400", rotate a child with transform-origin: 50% 50% and the default view-box reference box. The parser rotates about (150, 200) in local user coordinates instead of (250, 400).
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: reference box placed at zero instead of viewBox minimum
- confidence: sure

## Transform origins for images ignore CSS geometry
- where: packages/svg/src/cssTransformBox.ts:58 (userBoxOf)
- scenario: Set an image's x and width in CSS and rotate it around the center of its fill-box. Geometry lowering honors the CSS values, but the origin reader uses the raw XML attributes, defaulting to zero when they are absent. Rotation uses the wrong pivot.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: image bounds bypass geometry resolution
- confidence: sure

## Invalid cubic-bezier easing displaces the valid cascade fallback
- where: packages/svg/src/cssTiming.ts:54 (cssEasing)
- scenario: Follow animation-timing-function: linear with cubic-bezier(2,0,0,1). CSS rejects the latter because the first x control point is outside 0–1, while the parser accepts it and overrides linear.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: easing validation checks finiteness only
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

<!-- done: 12 findings, files read: 47 -->
