## An ID ending in .transform loses ordinary animation tracks
- where: packages/svg/src/animate/plan.ts:164 (planClip)
- scenario: A path with id `icon.transform` and target `icon.transform.opacity` loses its opacity track because the transform check treats part of its ID as the property.
- evidence: read
- severity: medium
- size: function
- cause: transform detection precedes target resolution
- confidence: sure

## Linear trim edges that cross produce the wrong dash length
- where: packages/svg/src/animate/trim.ts:174 (lowered)
- scenario: Animate trim start linearly from 0 to 1 against a fixed end of 0.5. The emitted dash shrinks from 0.5 to 0 across the entire span. It should reach zero halfway and stay empty.
- evidence: read
- severity: medium
- size: function
- cause: clamped span sampled only at edge keys
- confidence: sure

## Important keyframe declarations override valid keyframe values
- where: packages/svg/src/cssAnimation.ts:44 (stopsOf)
- scenario: A 50% keyframe declares `opacity: .5; opacity: .9 !important`. The import uses .9. CSS ignores the important keyframe declaration and uses .5.
- evidence: read
- severity: medium
- size: line
- cause: keyframe declarations retain important entries
- confidence: sure

## Zero-duration animations lose their fill
- where: packages/svg/src/cssAnimation.ts:196 (tracksOf)
- scenario: `animation: fade 0s forwards` with final opacity 0 leaves the imported element at its own opacity. CSS applies the final frame through forwards fill.
- evidence: read
- severity: medium
- size: function
- cause: zero-duration animation discarded wholesale
- confidence: sure

## A later animation erases an earlier animation outside its active interval
- where: packages/svg/src/cssAnimation.ts:235 (readCssAnimations)
- scenario: Two opacity animations run in succession, the second delayed by the duration of the first and with no backwards fill. The first should animate until the second starts. Import drops its track and holds static opacity through that interval.
- evidence: read
- severity: medium
- size: design
- cause: replace composition resolved across the entire timeline
- confidence: sure

## Animated trim hides the path fill when the stroke is empty
- where: packages/svg/src/animate/trim.ts:184 (lowered)
- scenario: A filled closed path with a stroke animates its trim end from 0 to 1. Export adds a visibility track to the entire path, hiding its fill during the empty trim. Trim applies only to the stroke.
- evidence: read
- severity: medium
- size: design
- cause: stroke visibility represented by element visibility
- confidence: sure

## Paused CSS animations play after import
- where: packages/svg/src/cssAnimationList.ts:25 (animationsOf)
- scenario: An SVG sets `animation: fade 1s linear both paused`. The cascade accepts the paused play state, but import emits the same time-varying track as for running, so the first frame does not stay frozen.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation.ts, packages/svg/src/cssTiming.ts
- size: function
- cause: cascaded play state omitted from animation record
- confidence: sure

## A lone hyphen ID produces an invalid animation selector
- where: packages/svg/src/animate/css.ts:35 (cssIdent)
- scenario: A legal SVG ID consisting of one hyphen is serialized as the selector `#-`. The lone hyphen needs escaping as a CSS identifier, so the generated selector never applies its animation.
- evidence: read
- severity: low
- size: line
- cause: lone hyphen omitted from identifier escaping
- confidence: sure

## Percent transform origins ignore the viewBox origin
- where: packages/svg/src/cssTransformBox.ts:77 (viewBoxOf)
- scenario: A path in `viewBox="100 200 80 60"` rotates about `transform-origin: 50% 50%`. Import turns it around (40,30) instead of (140,230).
- evidence: read
- severity: medium
- size: line
- cause: reference box coordinates forced to zero
- confidence: sure

## Language fallback matching runs in the wrong direction
- where: packages/svg/src/conditional.ts:27 (conditionsHold)
- scenario: A browser configured with only en-US imports a switch with an English child marked `systemLanguage="en"` and a default child. The importer skips the English child even though the listed language range matches en-US.
- evidence: read
- severity: medium
- size: line
- cause: language tag and range reversed in prefix comparison
- confidence: sure

## A passed-over CSS longhand can still replace the previous shorthand's name and timing
- where: packages/svg/src/cascade.ts:187 (cascadeOf)
- scenario: A rule declares `animation: fade 1s linear` then `animation: slide -1s ease`. CSS rejects the second declaration. Import rejects only its negative duration and plays slide with the previous duration.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssTiming.ts
- size: function
- cause: shorthand validated after expansion with per-longhand application
- confidence: sure

## CSS export wraps an explicit path animation endpoint of none in path()
- where: packages/svg/src/animate/css.ts:30 (cssValue)
- scenario: A sampled `d` track uses a valid SVG CSS endpoint string `none` to remove the shape. Export writes `d: path("none")`, an invalid declaration, and the geometry remains.
- evidence: read
- severity: medium
- size: line
- cause: all d values treated as path command text
- confidence: sure

## SMIL rejects semicolons even when a track writes a single set value
- where: packages/svg/src/animate/smil.ts:85 (animationsOf)
- scenario: A single font-family key names a quoted family containing a semicolon. It would be put in a set element's to attribute, which has no semicolon list, but the guard drops the whole track.
- evidence: read
- severity: low
- size: line
- cause: list validation applied to scalar set values
- confidence: sure

## Transform origins using stroke-box ignore stroke widths in em
- where: packages/svg/src/cssTransformBox.ts:39 (strokeOutset)
- scenario: A rectangle with a visible stroke, font-size 20px, stroke-width 1em, and a transform around the left edge of its stroke-box pivots at the geometry edge. The stroke extends 10 user units farther left, where the pivot belongs.
- evidence: read
- severity: medium
- size: function
- cause: stroke width parsed without the length reader
- confidence: likely

## Animated trim restarts independently on each subpath
- where: packages/svg/src/animate/trim.ts:40 (writesOnePath)
- scenario: A single unfilled path contains two separate equal-length open lines with butt caps. Animating the trim end to halfway should reveal the first line only. With one dash pattern on the SVG path, each subpath restarts that pattern and both lines draw.
- evidence: read
- severity: medium
- size: function
- cause: one SVG element assumed to have one dash origin
- confidence: sure

## CSS animation import ignores the effective timing declaration on duplicate stops
- where: packages/svg/src/cssAnimation.ts:41 (stopsOf)
- scenario: A keyframe gives animation-timing-function first as ease-in and then as linear. The following span eases in after import because the first declaration is selected. CSS uses the final valid declaration.
- evidence: read
- severity: medium
- size: line
- cause: first declaration selected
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
<!-- done: 16 findings, files read: 47 -->
