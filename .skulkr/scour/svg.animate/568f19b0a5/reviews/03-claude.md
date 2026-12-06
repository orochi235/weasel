## A @keyframes rule missing its 0% or 100% stop never animates from or to the element's value when the property is not declared on the element
- where: packages/svg/src/cssAnimation.ts:136 (tracksOf)
- scenario: `@keyframes fade { to { opacity: 0 } }` on a `<rect style="animation: fade 1s">` with no `opacity` of its own. `base` = `declaredOf(el, 'opacity') ?? el.getAttribute('opacity')` is null, so no 0% stop is added. The track is one key at t=1000 holding 0, so the rect shows opacity 0 throughout instead of fading from 1 to 0. `from { opacity: 0 }` (a fade-in) never gets back to 1 either, and for the same reason `fill: none` leaves the last value standing after the end, where it should revert (`baseValue` returns null). CSS fills a missing stop with the computed value: the inherited value, or the property's initial value.
- evidence: read
- severity: high
- fix: packages/svg/src/cssAnimation.ts
- size: function
- cause: missing stop filled only from a declared value, not the computed or initial one
- confidence: sure

## A per-keyframe `animation-timing-function: linear` is replaced by the animation's own easing
- where: packages/svg/src/cssAnimation.ts:83 (passKeys)
- scenario: `@keyframes k { 0% { opacity: 0; animation-timing-function: linear } 100% { opacity: 1 } }` with the default `ease`. `cssEasing('linear')` returns `undefined` (it uses undefined to mean linear), and `stopsOf` stores that. Then `stops[i-1].easing ?? a.easing` treats undefined as "not given" and falls back to `ease`. The segment imports eased. Only `null` (no timing function written) should fall back.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation.ts
- size: line
- cause: undefined means both "linear" and "unset"
- confidence: sure

## An infinite CSS animation that moves two or more properties never imports as a loop
- where: packages/svg/src/animations.ts:20 (readAnimations); packages/svg/src/cssAnimation.ts:206 (readCssAnimations)
- scenario: `@keyframes pulse { from { opacity: 0; fill: red } to { opacity: 1; fill: blue } }` with `animation: pulse 2s infinite`. `readCssAnimations` pushes one loop per animation but one track per property, so `css.loops.length` (1) never equals `css.tracks.length` (2). The clip is not marked as looping, and the user is warned that the periods cannot be held, though they share one period. The count also goes wrong when a later animation on the same property overrides an earlier one: the overridden one's loop is still counted.
- evidence: read
- severity: high
- fix: packages/svg/src/cssAnimation.ts, packages/svg/src/animations.ts
- size: function
- cause: loops counted per animation, compared against tracks
- confidence: sure

## Merging CSS tracks drops the SMIL clip's own duration and loop, without a warning
- where: packages/svg/src/animations.ts:16 (readAnimations)
- scenario: a document with a SMIL `<animate repeatCount="indefinite" dur="3s">` (where `readSmil` gives `loop: true, duration: 3000`) and a finite CSS animation. The merged clip is `{ version: 1, tracks }`. Because `css.loops` is empty, it gets neither `loop` nor `duration`, and nothing warns. The SMIL loop is silently lost. A finite SMIL duration longer than its last key, which holds a value at the end, is lost the same way.
- evidence: read
- severity: medium
- fix: packages/svg/src/animations.ts
- size: function
- cause: the merged clip is rebuilt without SMIL's fields
- confidence: sure

## The SMIL writer silently writes steps or a sampled easing between non-numeric values as a plain linear tween
- where: packages/svg/src/animate/smil.ts:50 (spanPoints)
- scenario: a `fill` track keyed `'#ff0000'` → `'#0000ff'`, or a `d` track, with easing `{ steps: 4 }` or `linear(...)` points. `smilTimingOf` returns `expand`. `lerpFor` returns null for string values, and the span becomes `{ mode: 'linear' }`: SMIL tweens smoothly where the clip steps four times. No warning is given. The CSS writer keeps the steps, so the two formats disagree.
- evidence: read
- severity: low
- fix: packages/svg/src/animate/smil.ts
- size: function
- cause: fallback when no lerp exists drops the easing unreported
- confidence: sure

## A `font-size` in `rem` (or `vw`/`vh`) gives every `em` length under it a 1-unit-per-number basis
- where: packages/svg/src/fontSize.ts:68 (fontSizeOf)
- scenario: `<text style="font-size: 1.5rem; letter-spacing: 0.1em">`. `computedFontSize('1.5rem')` is undefined (the unit is neither em/ex, %, nor absolute), so `fontSizeOf` falls back to `parseFloat` and returns 1.5. `computeFontRelative` then writes letter-spacing as 0.15 instead of 2.4, and a child's `font-size: 2em` computes to 3. The test `/(?:%|em|ex)\s*$/` also matches `rem` by its tail. `media.ts` already treats `rem` as 16px.
- evidence: read
- severity: low
- fix: packages/svg/src/fontSize.ts
- size: function
- cause: parseFloat fallback on an unconverted unit
- confidence: likely

## A finite CSS animation with `iteration-count: 0` and a delay throws
- where: packages/svg/src/cssAnimation.ts:162 (tracksOf)
- scenario: `animation: k 1s 0.5s 0`. `laidOut` loops `Math.ceil(0)` times, so `keys` is empty and `first` is undefined. With `a.delay > 0`, `first.value` (when it fills backwards) or `first.easing = STEP` (otherwise) throws a TypeError, and the whole import fails.
- evidence: read
- severity: low
- fix: packages/svg/src/cssAnimation.ts
- size: line
- cause: unguarded empty key list
- confidence: sure

## Keyframe offsets closer than 0.0001% merge into one selector after rounding
- where: packages/svg/src/animate/css.ts:57 (offsetsOf)
- scenario: a 20 s clip with keys at 1000 ms and 1000.01 ms gives offsets 5 and 5.00005. They differ, so `offsetsOf` does not nudge them apart, but `numText` rounds both to `5%`. Two selectors at one offset merge, and the earlier key is lost. The nudge compares unrounded offsets, so it misses values that differ only below the rounding.
- evidence: read
- severity: low
- fix: packages/svg/src/animate/css.ts
- size: line
- cause: dedupe before rounding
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
