## CSS import holds a keyframe's value from t=0 when the element doesn't declare the property, instead of animating from its computed value
- where: packages/svg/src/cssAnimation.ts:131 (tracksOf)
- scenario: `<rect class="f"/>` with `.f { animation: fade 1s }` and `@keyframes fade { to { opacity: 0 } }` (or `50% { opacity: .5 }`). `base = declaredOf(el, 'opacity') ?? el.getAttribute('opacity')` is null because nothing sets opacity on the element, so no implicit 0% stop is added. The track is the single key `{t: 1000, value: 0}`, which holds 0 from the start: the rect is invisible for the whole second instead of fading from 1. CSS builds the implicit 0%/100% keyframe from the computed value: the inherited value for an inherited property (`fill` set on a parent `<g>`), the initial value otherwise (opacity 1). The same null base also skips the `fill: none` reset after the end, so the end value sticks.
- evidence: read
- severity: high
- fix: packages/svg/src/cssAnimation.ts (and the caller's style context or property initial values)
- size: function
- cause: base read from the element's own declared value only, with no inheritance and no initial value
- confidence: sure

## SMIL export writes an overshooting cubic-bezier as keySplines, which SMIL rejects
- where: packages/svg/src/animate/easing.ts:124 (smilTimingOf)
- scenario: a key eased by `{ bezier: [0.68, -0.55, 0.265, 1.55] }`, for example one imported from CSS `cubic-bezier(0.68,-0.55,0.265,1.55)`. `smilTimingOf` returns `calcMode: 'spline'` with `keySplines="0.68 -0.55 0.265 1.55"`. SMIL requires all four keySplines values in 0..1, so browsers drop the whole `<animate>` as an error and the node never moves. It should expand the curve into points (as it already does for curves it has no form for) when y1 or y2 falls outside [0, 1]. CSS and Lottie accept such a curve, so only the SMIL path is wrong.
- evidence: read
- severity: medium
- size: line
- cause: keySplines range not checked
- confidence: likely

## Merging CSS with SMIL animations silently drops SMIL's loop and duration
- where: packages/svg/src/animations.ts:15 (readAnimations)
- scenario: a document with a SMIL `<animate repeatCount="indefinite">` (so `smil.loop === true` and its tracks hold one period) and a finite CSS animation on another element. The merged clip is built as `{ version: 1, tracks }`. `cssLoops` is false, so `loop` and `duration` are never set, and the warning fires only when `css.loops.length > 0`. The SMIL animation plays once with no warning. A non-looping SMIL clip's `duration` (time held past its last key) is dropped the same way.
- evidence: read
- severity: medium
- size: function
- cause: SMIL clip's loop and duration not carried into the merged clip
- confidence: likely

## `font-size` in `rem` is read as that many user units in every em conversion
- where: packages/svg/src/fontSize.ts:71 (fontSizeOf) / :82 (computeFontRelative)
- scenario: `<g style="font-size: 1.5rem; stroke-width: 0.1em">`. `computeFontRelative` matches `rem` by its `em$` test, but `computedFontSize` returns undefined for unit `rem`, so the value stays "1.5rem". `fontSizeOf` then falls back to `parseFloat` and gives 1.5, so `0.1em` becomes 0.15 instead of 2.4, with no warning. Children inherit "1.5rem" and every em length under them is wrong the same way. `rem` is common in CSS-styled SVG exported from the web. It should be 1.5 × the root font size (16 when unset), the way `media.ts` already treats `rem`.
- evidence: read
- severity: medium
- size: line
- cause: `rem` missing from the font-size unit table; parseFloat fallback hides it
- confidence: sure

## CSS import throws on `animation-iteration-count: 0` with a delay
- where: packages/svg/src/cssAnimation.ts:166 (tracksOf)
- scenario: `animation: a 1s 0.5s 0` (or the longhand set to `0`). `laidOut` loops `Math.ceil(0)` times, so `keys` is `[]`. `first = keys[0]` is undefined, and since `a.delay > 0` the code reads `first.value` (fill backwards/both) or assigns `first.easing = STEP`. Either way it throws a TypeError, and the parse fails instead of importing an animation that shows nothing.
- evidence: read
- severity: low
- size: line
- cause: empty key list not guarded
- confidence: sure

## An invalid `animation-iteration-count` longhand is imported as an infinite loop
- where: packages/svg/src/cssTiming.ts:131 (animationsOf)
- scenario: `animation: spin 1s; animation-iteration-count: auto` (or any typo). `Number('auto')` is NaN. In `cssAnimation.ts`, `Number.isFinite(NaN)` is false, so `laidOut` and `tracksOf` treat it as `infinite` and record a loop. CSS ignores the invalid declaration, so the count stays the shorthand's (1). The invalid `animation-timing-function` longhand has the same problem: it falls to `ease` (`NAMED_EASE`) rather than the shorthand item's easing.
- evidence: read
- severity: low
- size: line
- cause: invalid longhand values not rejected back to the shorthand value
- confidence: sure

## Fill and stroke animations on a text node with an aligned (inner/outer) stroke have no effect, with no warning
- where: packages/svg/src/alignedTextStroke.ts:121 (alignedTextXml), reached from packages/svg/src/animate/plan.ts:139 (planClip)
- scenario: text with `stroke.align: 'outer'`, animated by a clip track `t.fill`. The node is written as `<g wzl:role="stroke-group">` around the `<text>` and its copies. `serializeAnimated` puts the id, and with it the CSS rule or the `<animate>`, on that `<g>`, and `writesSiblings` sees one element, so nothing warns. The inner `<text>` carries its own `fill` attribute and the copies their own `stroke`, so the `<g>`'s animated fill or stroke is never inherited. `CARRIES.text` accepts the track and the result is a still image. Opacity still works.
- evidence: read
- severity: low
- fix: packages/svg/src/animate/plan.ts
- size: function
- cause: planner assumes a text node's first element is the `<text>` itself
- confidence: likely

## CSS import cannot loop an infinite animation with a negative delay, and the warning misstates why
- where: packages/svg/src/cssAnimation.ts:172 (tracksOf), packages/svg/src/animations.ts:18
- scenario: staggered loaders written as `animation: pulse 1s infinite; animation-delay: -0.3s`. Keys are laid out from t = -300, and the loop's `begin` is -300. `readAnimations` requires `begin === 0`, so the clip doesn't loop and warns "repeat forever on periods one clip loop cannot hold", although the periods agree. Shifting the keys by the delay modulo the period would let the clip loop.
- evidence: read
- severity: low
- size: function
- cause: negative delay not folded into the period phase
- confidence: likely

## `steps(n, jump-none | jump-both)` and `linear(...)` are flattened on import although clip easings carry them
- where: packages/svg/src/cssTiming.ts:63 (cssEasing)
- scenario: `animation-timing-function: steps(4, jump-none)` is read as `steps(4, end)`, and `linear(0, 0.25 75%, 1)` as plain linear, each with a warning that says "not carried yet". The clip key easing has `jump: 'none' | 'both'` and `{ linear: points }`, and `animate/easing.ts` writes both back out. Reading them back gives a different animation for no reason. `reversedEasing` would also need to keep `none`/`both` unchanged; today it maps them to `start`.
- evidence: read
- severity: low
- size: function
- cause: import table predates the clip easing forms
- confidence: likely

## Files read
packages/svg/src/__fixtures__/fixtures.ts
packages/svg/src/absoluteUnits.ts
packages/svg/src/alignedTextStroke.ts
packages/svg/src/animate/css.ts
packages/svg/src/animate/easing.ts
packages/svg/src/animate/index.ts
packages/svg/src/animate/plan.ts
packages/svg/src/animate/smil.ts
packages/svg/src/animate/trim.ts
packages/svg/src/animationTypes.ts
packages/svg/src/animations.ts
packages/svg/src/bakeTransforms.ts
packages/svg/src/bitmapHref.ts
packages/svg/src/booleanGroup.ts
packages/svg/src/cascade.ts
packages/svg/src/color.ts
packages/svg/src/condition.ts
packages/svg/src/conditional.ts
packages/svg/src/container.ts
packages/svg/src/cssAnimation.ts
packages/svg/src/cssScan.ts
packages/svg/src/cssTiming.ts
packages/svg/src/decorateXml.ts
packages/svg/src/draftFades.ts
packages/svg/src/draftPaint.ts
packages/svg/src/draftPose.ts
packages/svg/src/draftSpecs.ts
packages/svg/src/draftTakes.ts
packages/svg/src/elements.ts
packages/svg/src/fadePaint.ts
packages/svg/src/fillPaint.ts
packages/svg/src/fontSize.ts
packages/svg/src/framedText.ts
packages/svg/src/fromKit.ts
packages/svg/src/glyphRises.ts
packages/svg/src/glyphShifts.ts
packages/svg/src/glyphTurns.ts
packages/svg/src/gradientStops.ts
packages/svg/src/gradients.ts

<!-- done: 9 findings, files read: 39 -->
