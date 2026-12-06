## A CSS animation moving two or more properties forever is never imported as a loop
- where: packages/svg/src/animations.ts:20 (readAnimations), packages/svg/src/cssAnimation.ts:204 (readCssAnimations)
- scenario: `@keyframes pulse { from { opacity: 0; fill: red } to { opacity: 1; fill: blue } }` with `#a { animation: pulse 1s infinite }`. `readCssAnimations` pushes one `CssLoop` per animation (`if (loop && tracks.length > 0) loops.push(loop)`) but one track per property, so `css.loops.length` is 1 and `css.tracks.length` is 2. `cssLoops` needs `css.loops.length === css.tracks.length`, so it is false: the clip gets no `loop`, plays once, and the user is warned that the animations "repeat forever on periods one clip loop cannot hold", which is untrue. It should loop with `duration` 1000.
- evidence: read
- severity: high
- fix: packages/svg/src/cssAnimation.ts, packages/svg/src/animations.ts
- size: line
- cause: loops counted per animation, compared with tracks counted per property
- confidence: sure

## A per-keyframe `animation-timing-function: linear` falls back to the animation's easing
- where: packages/svg/src/cssAnimation.ts:85 (passKeys)
- scenario: `@keyframes k { 0% { opacity: 0; animation-timing-function: linear } 100% { opacity: 1 } }` run by `animation: k 1s` (default `ease`). `stopsOf` stores `cssEasing('linear')`, which is `undefined` (linear). `passKeys` then computes `stops[i - 1].easing ?? a.easing`, and `??` treats that `undefined` as "not given", so the segment gets `ease`. CSS plays it linearly. `null` already marks "not given", so linear needs its own value here.
- evidence: read
- severity: medium
- cause: `undefined` means both "linear" and "unset" for one `??`
- size: line
- confidence: sure

## SMIL writer emits keySplines with control points outside 0..1, which SMIL rejects
- where: packages/svg/src/animate/easing.ts:124 (smilTimingOf)
- scenario: a clip key eased by `{ bezier: [0.34, 1.56, 0.64, 1] }` or `'easeOutBack'` becomes `calcMode="spline" keySplines="0.34 1.56 0.64 1"`. SMIL requires all four keySplines values to lie in 0..1, and browsers treat an out-of-range value as an error, so the animation does not run. A bezier with y outside 0..1 should go through `expand` (sampled points), as the other easings SMIL has no form for do.
- evidence: read
- severity: medium
- cause: bezier y range not checked before using spline mode
- size: line
- confidence: likely

## Merging CSS animations drops the SMIL clip's loop and duration
- where: packages/svg/src/animations.ts:17 (readAnimations)
- scenario: a document with a looping SMIL `<animate repeatCount="indefinite" dur="2s">` and a CSS animation that runs once. `readSmil` returns `{ loop: true, duration: 2000 }`, but the merged clip is built as `{ version: 1, tracks }`. `cssLoops` is false, and `css.loops` is empty, so there is no warning either. The SMIL animation now plays once, silently, and a SMIL `duration` longer than its last key is lost even when nothing loops.
- evidence: read
- severity: medium
- cause: merged clip rebuilt from tracks only; the smil clip's timing is not carried or reported
- size: function
- confidence: sure

## A negative `animation-delay` gives keys before 0 and loses the loop
- where: packages/svg/src/cssAnimation.ts:103 (laidOut), packages/svg/src/cssAnimation.ts:172 (tracksOf)
- scenario: the common staggered-spinner pattern `animation: spin 1s -0.25s infinite`. `cssTime` accepts the sign, so `start = a.delay + k * a.duration` puts the pass at -250..750 ms. The keys before 0 stay in the track, the clip runs to 750 ms, and `loop.begin` is -250. That fails `l.begin === 0` in `readAnimations`, so the clip does not loop and the user gets the misleading "periods one clip loop cannot hold" warning. CSS starts the animation 250 ms into its first pass and loops it on a 1 s period from 0. The keys should be shifted into one period starting at 0, or the begin should be wrapped modulo the period.
- evidence: read
- severity: medium
- cause: negative delay not normalized
- size: function
- confidence: likely

## `fontSizeOf` reads a font size the property reader rejects as its leading number
- where: packages/svg/src/fontSize.ts:68 (fontSizeOf)
- scenario: `font-size: 2rem` (or `2vw`). `readFontSize` in properties.ts does not honor `rem` (supports.test lists `['font-size', '1rem']` as not honored), so the text is not set at 2 user units. But `computedFontSize` returns undefined for `rem`, and `fontSizeOf` then falls back to `parseFloat(raw)`, which is 2. A child `letter-spacing: 0.5em` or `stroke-width: 1em` is then computed against 2 instead of the size the text actually uses. The same question gets two answers. The fallback should give what the reader gives (the inherited size, or `DEFAULT_FONT_SIZE`), not the bare number.
- evidence: read
- severity: low
- cause: parseFloat fallback ignores the unit
- size: line
- confidence: likely

## SMIL writer silently drops the easing of a span between string color values
- where: packages/svg/src/animate/smil.ts:44 (spanPoints)
- scenario: a `fill` track keyed `'#ff0000'` → `'#0000ff'` with a `{ steps: 4 }` easing, or with a named easing that has no bezier form. `smilTimingOf` asks for `expand`, `lerpFor` returns null for two strings, and the span is written plain linear, with no warning. A steps easing comes out as a smooth fade. Parse the colors to lerp them, or warn that the easing is lost.
- evidence: read
- severity: low
- cause: lerp only for numbers and number arrays
- size: function
- confidence: sure

## `none` in the `animation` shorthand overrides the animation's name
- where: packages/svg/src/cssTiming.ts:85 (readShorthand)
- scenario: `animation: spin 1s none`. `none` is excluded from the fill-mode branch (`word !== 'none'`), falls through to `cssEasing('none')`, which returns null, so `out.name = 'none'` replaces `spin`, and `animationsOf` drops the animation. CSS gives a keyword to the other longhand first, so `none` here is the fill mode and `spin` should run.
- evidence: read
- severity: low
- cause: the token assigned to the name last overwrites a name already read
- size: line
- confidence: sure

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

<!-- done: 8 findings, files read: 39 -->
