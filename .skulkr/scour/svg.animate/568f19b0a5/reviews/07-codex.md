## CSS export drops valid animations on a node whose ID is a single hyphen
- where: packages/svg/src/animate/css.ts:35 (cssIdent)
- scenario: Export an opacity clip targeting `-.opacity` on a path with id `-` → the stylesheet uses the invalid selector `#-`, so the path never animates. The selector should escape the standalone hyphen.
- evidence: read
- severity: low
- size: line
- cause: incomplete CSS identifier escaping
- confidence: sure

## An ID ending in .transform prevents unrelated properties from animating
- where: packages/svg/src/animate/plan.ts:164 (planClip)
- scenario: Animate opacity on a node named `logo.transform` → the writer rejects `logo.transform.opacity` as a transform track before resolving the node ID, even though dotted IDs are supported and opacity is writable.
- evidence: read
- severity: medium
- size: function
- cause: transform detection precedes target resolution
- confidence: sure

## An empty animated trim hides the path's fill
- where: packages/svg/src/animate/trim.ts:181 (lowered)
- scenario: Export a filled red shape with a stroke whose trim end goes from 0 to 1 → the generated visibility track hides the red fill while the stroke span is empty. Only the stroke should disappear.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: design
- cause: stroke visibility applied to the entire path
- confidence: sure

## A moving trim draws before its edges cross
- where: packages/svg/src/animate/trim.ts:176 (lowered)
- scenario: Hold start at 0.5 and animate end linearly from 0.25 to 0.75 → the exported dash interpolates from length 0 to 0.25 over the whole span. The stroke should stay empty for the first half and grow only after end crosses start.
- evidence: read
- severity: medium
- size: function
- cause: clamped length interpolated without a key at the crossing
- confidence: sure

## Animated trim repeats from the start of every subpath
- where: packages/svg/src/animate/trim.ts:40 (writesOnePath)
- scenario: Animate the trim end from 0 to 1 on one SVG path containing two separate equal-length contours → the generated dash begins on both contours because SVG resets dashing at each subpath. At one-quarter progress, only the first half of the first contour should be drawn.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: design
- cause: one path element treated as one continuous dash domain
- confidence: sure

## Important declarations inside keyframes override valid stops on import
- where: packages/svg/src/cssAnimation.ts:46 (stopsOf)
- scenario: Import `@keyframes fade { from { opacity: 0; opacity: 1 !important } to { opacity: .5 } }` → the importer starts at 1 because the later declaration replaces the earlier stop. CSS ignores important declarations inside keyframes, so the start should be 0.
- evidence: read
- severity: medium
- size: line
- cause: keyframe declarations ignore the importance flag
- confidence: sure

## Zero-duration CSS animations lose their fill values
- where: packages/svg/src/cssAnimation.ts:196 (tracksOf)
- scenario: Import `animation: state 0s forwards` with a final opacity of .5 → the animation is dropped and the node stays at its underlying opacity. A zero-duration animation with forwards fill should apply its final value.
- evidence: read
- severity: medium
- size: function
- cause: zero duration treated as no effect
- confidence: sure

## A later delayed CSS animation erases an earlier animation during the delay
- where: packages/svg/src/cssAnimation.ts:235 (readCssAnimations)
- scenario: Set `animation: fade-in 1s, fade-out 1s 1s forwards`, both moving opacity → the importer drops fade-in entirely. During the first second fade-out has no backwards fill, so fade-in should run.
- evidence: read
- severity: medium
- size: design
- cause: replacement applied to the entire timeline
- confidence: sure

## Paused CSS animations start playing after import
- where: packages/svg/src/cssAnimationList.ts:23 (animationsOf)
- scenario: Import a loading icon with a two-second infinite rotation and `animation-play-state: paused` → the cascade recognizes the paused declaration, but the clip loops the rotation. The icon should hold its initial animated frame.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssTiming.ts, packages/svg/src/cssAnimation.ts
- size: function
- cause: play state omitted when constructing animations
- confidence: sure

## Invalid cubic-bezier declarations displace valid fallbacks
- where: packages/svg/src/cssTiming.ts:57 (cssEasing)
- scenario: Declare `animation-timing-function: linear; animation-timing-function: cubic-bezier(1.2, 0, 0.5, 1)` → the importer accepts the second value and discards linear. CSS requires both x coordinates in [0, 1] and keeps the earlier value.
- evidence: read
- severity: medium
- size: line
- cause: bezier parser validates finiteness only
- confidence: sure

## Invalid animation shorthand can partially replace a valid animation
- where: packages/svg/src/cssTiming.ts:100 (shorthandParts)
- scenario: Declare `animation: fade 1s; animation: 2s red blue` → the parser overwrites the first name token with blue and applies the second declaration as a two-second animation. CSS rejects the shorthand with two names and keeps fade.
- evidence: read
- severity: medium
- fix: packages/svg/src/shorthands.ts
- size: function
- cause: duplicate shorthand components overwrite one another
- confidence: sure

## CSS transforms on images use raw attributes for their reference boxes
- where: packages/svg/src/cssTransformBox.ts:60 (userBoxOf)
- scenario: Import an image with `width="100px" height="100px"` and `transform-box: fill-box; transform: translateX(50%)` → `Number("100px")` gives NaN and the translate matrix carries NaN. The image should translate 50 user units using its resolved width.
- evidence: read
- severity: medium
- size: function
- cause: raw numeric conversion bypasses image length resolution
- confidence: sure

## Transform reference boxes include unselected switch children
- where: packages/svg/src/cssTransformBox.ts:65 (userBoxOf)
- scenario: Rotate a switch about the center of its fill box, with a 20px first matching child and a 200px fallback → the fallback increases the computed box and moves the pivot even though it draws nothing. The box should come from the selected child.
- evidence: read
- severity: medium
- size: line
- cause: raw child traversal bypasses conditional selection
- confidence: sure

## Language matching in switch reverses the language-range prefix
- where: packages/svg/src/conditional.ts:27 (conditionsHold)
- scenario: With browser language `en-US`, a switch's `systemLanguage="en"` branch is skipped and its fallback is drawn. The requested range `en` should match `en-US` before the fallback.
- evidence: read
- severity: medium
- size: line
- cause: prefix comparison tests the range against the user language in reverse
- confidence: sure

## Same-offset keyframe blocks lose their shared easing
- where: packages/svg/src/cssAnimation.ts:41 (stopsOf)
- scenario: Import `from { opacity: 0 } from { animation-timing-function: linear } to { opacity: 1 }` under the default ease → the opacity stop retains default ease because the later timing-only block never updates it. Properties at the shared offset should use the declared linear timing.
- evidence: read
- severity: medium
- size: function
- cause: easing attached before cascading blocks at a shared offset
- confidence: sure

## A dash animation ignores a switch that occurs just before its next key
- where: packages/svg/src/dashSwitch.ts:40 (turnedOver)
- scenario: Animate from none to a dash pattern with `linear(0 99.8%, 1 100%)` → the half-way switch at 99.9% is beyond the final sample at 255/256, so the dash appears only at the end. The last sample interval should be searched as well.
- evidence: read
- severity: low
- size: line
- cause: crossing search excludes the final sample interval
- confidence: sure

## Animated path trim replaces an explicit visibility track
- where: packages/svg/src/animate/trim.ts:181 (lowered)
- scenario: Export a reveal with a trim that starts empty and a visibility track that hides the path later → the generated trim visibility track is appended after the explicit one, and its visible values override the later authored hide. Both conditions should determine visibility.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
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

<!-- done: 17 findings, files read: 47 -->
