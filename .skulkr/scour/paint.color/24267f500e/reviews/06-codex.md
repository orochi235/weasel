## Headless color validation accepts malformed color functions
- where: packages/paint/src/cssColor.ts:47 (isColorFunction)
- scenario: parsesAsColor('hwb(red)', null) returns true because the function is recognized and balanced. The browser rejects the same value because HWB needs hue, whiteness and blackness.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: balanced function shape substitutes for argument validation
- confidence: sure

## The RGB parser accepts mixed units in legacy comma syntax
- where: packages/paint/src/color.ts:222 (parseRgbFunction)
- scenario: tryParseColor('rgb(100%, 0, 0)') returns opaque red and parsesAsColor with its headless fallback accepts it. In a browser, the legacy comma form requires all three RGB channels to use the same unit category and rejects it. The space-separated form legitimately permits the mixture.
- evidence: read
- severity: low
- fix:
- size: function
- cause: channel validation lacks a legacy unit-consistency check
- confidence: sure

## The CSS number regex accepts a decimal point without a following digit
- where: packages/paint/src/color.ts:192 (CSS_NUMBER)
- scenario: tryParseColor('rgb(255. 0 0)') yields red and headless validation accepts it. CSS tokenizes the trailing dot separately and rejects the color.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fractional part allows zero digits after the dot
- confidence: sure

## Paint validation accepts a built-in texture without its handle
- where: packages/paint/src/isPaint.ts:13 (BUILTIN_SHAPES)
- scenario: Loading a truncated stored paint { kind: 'texture' } passes isPaint and is admitted as a registered kind, even though the built-in texture variant requires a handle to draw.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: texture omitted from built-in shape checks
- confidence: sure

## Uppercase VAR bypasses the CSS variable exclusion
- where: packages/paint/src/cssColor.ts:17 (parsesAsColor)
- scenario: A browser-backed TokenPanel classifies VAR(--accent) as a color because the substring guard only searches for lowercase var( and CSS.supports accepts the substitution. The equivalent lowercase spelling is rejected as intended.
- evidence: read
- severity: low
- fix:
- size: line
- cause: case-sensitive search for a case-insensitive CSS function
- confidence: sure

## Gamut clipping skips the saturated blue boundary
- where: packages/paint/src/colorSpaces.ts:93 (clipToGamut)
- scenario: Asking oklchDegToHex for the chroma ceiling at sRGB blue's lightness and hue, approximately L=0.4520137 and H=264.05202, with C=0.4 returns a less saturated blue than asking with C=0.3132144 (approximately pure blue). Along this ray the red channel goes negative and comes back to zero near the blue corner. The bisection discards the blue corner after seeing an out-of-gamut midpoint, even though the helper promises the chroma ceiling.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bisection assumes gamut membership is monotonic along a constant-lightness hue ray
- confidence: likely

## A fixed-size marker remains visible at the absent end of a stroke tween
- where: packages/paint/src/lerpPaint.ts:177 (lerpStroke)
- scenario: Tween from no stroke to a stroke with markerEnd { key: 'arrow', size: 10, drawing: { d: 'M0 0L-1 1L-1 -1Z', fill: { color: 'red' } } } and solid red line paint. At t=0 the output has width and line paint opacity zero but still carries the fixed-size head, which renders at full color through the fade. The absent stroke end should have no visible decoration.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: marker references and their independent paints are copied unchanged from the present stroke
- confidence: sure

## Tapered strokes keep their authored anchor widths while fading in
- where: packages/paint/src/lerpPaint.ts:188 (lerpStroke)
- scenario: Tween from null to a solid, width-8 two-anchor stroke with vertexWidths [4, 8]. At t=0.25 the nominal width becomes 2 but the ribbon still uses [4, 8], so it fades at its full authored thickness instead of thinning along with the nominal width. The same jump occurs in reverse on fade-out.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absent-side interpolation synthesizes only the nominal width
- confidence: sure

## Changing a gradient's interpolation space makes the tween jump halfway
- where: packages/paint/src/lerpPaint.ts:100 (lerpGradient)
- scenario: Tween between otherwise identical opaque black-to-white gradients with interpolate 'rgb' and 'oklab'. Every stop and geometric field stays constant but the rendered ramp midpoint abruptly switches from about #808080 to #636363 at t=0.5 because the interpolation space is taken wholesale from the nearer side.
- evidence: read
- severity: low
- fix:
- size: design
- cause: stop tweening cannot continuously represent a change of interpolation space
- confidence: sure

## Files read

packages/paint/src/alignedStrokeRect.ts
packages/paint/src/chromaCurve.ts
packages/paint/src/color.ts
packages/paint/src/colorSpaces.ts
packages/paint/src/commandPaint.ts
packages/paint/src/contrast.ts
packages/paint/src/cssColor.ts
packages/paint/src/gradient.ts
packages/paint/src/hex.ts
packages/paint/src/hexAlpha.ts
packages/paint/src/hsl.ts
packages/paint/src/hue.ts
packages/paint/src/index.ts
packages/paint/src/isPaint.ts
packages/paint/src/lerpPaint.ts
packages/paint/src/markerRef.ts

<!-- done: 9 findings, files read: 16 -->
