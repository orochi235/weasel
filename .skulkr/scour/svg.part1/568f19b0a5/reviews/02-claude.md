## A keyframe's own `animation-timing-function: linear` is replaced by the animation's easing
- where: packages/svg/src/cssAnimation.ts:93 (passKeys)
- scenario: `@keyframes k { 0% { opacity: 0; animation-timing-function: linear } 100% { opacity: 1 } }` run by `animation: k 1s` (default `ease`). `stopsOf` stores the keyframe's easing as `cssEasing('linear')`, which is `undefined`, meaning linear. `passKeys` then takes `stops[i - 1].easing ?? a.easing`, and `??` treats that `undefined` like `null` ("no timing function given"). The segment is imported eased by `ease` when it should be linear. This happens for every keyframe that asks for linear inside a non-linear animation.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation.ts
- size: line
- cause: `??` conflates undefined (linear) with null (not given)
- confidence: sure

## An infinite CSS animation that moves more than one property never imports as a looping clip
- where: packages/svg/src/cssAnimation.ts:205 (readCssAnimations), packages/svg/src/animations.ts:20 (readAnimations)
- scenario: `@keyframes pulse { 0% { opacity: 1; fill: red } 50% { opacity: .5; fill: blue } 100% { opacity: 1; fill: red } }` with `animation: pulse 1s infinite`. `readCssAnimations` pushes one `CssLoop` per animation but one track per property, so it returns 2 tracks and 1 loop. `readAnimations` makes the clip loop only when `css.loops.length === css.tracks.length`, which fails here. The clip is imported as one period, with the warning "repeat forever on periods one clip loop cannot hold", even though every track loops forever from 0 on the same period. Separately, a loop is still pushed for an animation whose tracks a later animation on the same targets all replaced.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation.ts, packages/svg/src/animations.ts
- size: function
- cause: loops counted per animation, compared against a count of tracks
- confidence: sure

## Merging finite CSS tracks into a looping SMIL clip silently drops the SMIL clip's `loop` and `duration`
- where: packages/svg/src/animations.ts:16 (readAnimations)
- scenario: a document with `<animate … repeatCount="indefinite">` (so `readSmil` returns `loop: true` and a `duration`) and one finite CSS animation. `css.loops` is empty, so `cssLoops` is false and no branch runs. The new clip `{ version: 1, tracks }` keeps no `loop` and no `duration`, and no warning is given: the SMIL animation plays once, for the length of its last key. When `css.loops` is empty but SMIL loops, it should either warn as the CSS branch does or keep SMIL's period. Losing `duration` also cuts a SMIL clip whose duration ran past its last key (a freeze or hold).
- evidence: read
- severity: medium
- size: function
- cause: only CSS loops are considered when deciding the merged clip's timing
- confidence: sure

## `animation: spin 1s none` loses the animation: the fill-mode `none` overwrites the name
- where: packages/svg/src/cssTiming.ts:85 (readShorthand)
- scenario: the shorthand item `spin 1s none`. `spin` becomes the name. Then `none` skips the fill branch (`word !== 'none'`), `cssEasing('none')` returns null, and `out.name = 'none'` replaces `spin`. `animationsOf` then drops the animation as `none`. CSS reads that `none` as `animation-fill-mode` once a name has been found.
- evidence: read
- severity: low
- size: line
- cause: a later name-like token overwrites an earlier name
- confidence: sure

## A `transform-origin` with one unreadable component turns about the wrong point and contradicts its warning
- where: packages/svg/src/cssAnimation.ts:128 (tracksOf)
- scenario: `transform-origin: 10px center`. `origin` is `[10, null]`, so the warning says the import "turns about 0 0", but `at = [10, origin[1] ?? origin[0] ?? 0]` is `[10, 10]`, because `null ?? 10` is 10. The rotation is imported about (10, 10), which is neither the authored point nor the point the warning names.
- evidence: read
- severity: low
- size: line
- cause: `??` fallback applied to a component that is null for being unreadable
- confidence: sure

## `font-size` in `rem` (or `vw`/`vh`) reads as that bare number of user units
- where: packages/svg/src/fontSize.ts:71 (fontSizeOf), packages/svg/src/fontSize.ts:53 (computedFontSize)
- scenario: `font-size: 1.5rem` on web-authored SVG. `computedFontSize` returns undefined for `rem`, because neither `emsPer` nor `absolutePx` knows it. `fontSizeOf` then falls back to `parseFloat('1.5rem')`, which is 1.5, so the text is set at 1.5 user units and not 24. Every em length below it is computed against 1.5 as well. Taking the root size (16, or the root's computed font-size) would be right; `DEFAULT_FONT_SIZE` would at least be close. This holds unless the cascade rejects `rem` before it reaches here, which I did not trace.
- evidence: read
- severity: medium
- size: line
- cause: `parseFloat` fallback on an unconverted unit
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

<!-- done: 6 findings, files read: 39 -->
