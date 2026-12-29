## Server-side color validation accepts malformed nested and relative colors
- where: packages/paint/src/cssColor.ts:74 (isColorFunction)
- scenario: `parsesAsColor('rgb(calc(50%))', null)` and `parsesAsColor('rgb(from red)', null)` both return true despite missing channels. The browser path rejects them, so invalid declarations can pass validation before hydration.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: nesting or a relative prefix bypasses channel validation
- confidence: sure

## Gradient interpolation gives invisible paint a visible color contribution
- where: packages/paint/src/lerpPaint.ts:114 (lerpGradient)
- scenario: Tween two otherwise identical linear gradients with all-red stops and opacity 0 on one side and all-blue stops and opacity 1 on the other. The midpoint draws purple at half opacity. The equivalent solid tween draws blue at half opacity because the transparent red contributes no color. With a clear blue stop on the opaque side, the midpoint even draws red where both inputs are fully transparent.
- evidence: read
- severity: medium
- fix: packages/paint/src/lerpRamps.ts
- size: design
- cause: paint opacity is interpolated separately from stop alpha and color
- confidence: sure

## A gradient tween quantizes authored stop alpha even at its endpoints
- where: packages/paint/src/lerpPaint.ts:95 (mixStopColor)
- scenario: Give two matching linear gradients different stop colors, with an endpoint stop authored as `rgb(255 0 0 / 0.5)`. At the tween endpoint that should draw the authored gradient, the stop becomes `#ff000080`, whose alpha is 128/255. A stop authored with alpha 0.001 becomes fully clear. Endpoint stops should retain the original color string and sampled alpha.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: endpoint stop colors pass through an eight-bit mix format
- confidence: sure

## Escaped CSS substitution names bypass browser-path color validation
- where: packages/paint/src/cssColor.ts:24 (parsesAsColor)
- scenario: Pass the CSS declaration value `v\61r(--accent)` in a browser with CSS.supports. CSS decodes the escaped identifier as var and accepts the substitution in the color property without establishing that it is a color. The raw-text filter misses it and returns true, although the same substitution spelled var is rejected.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: substitution filtering compares raw text before CSS identifier unescaping
- confidence: sure

## The premultiplied blend signature accepts RGB triples and returns clear pixels
- where: packages/paint/src/gradient.ts:28 (lerpPremultiplied)
- scenario: `lerpPremultiplied([1, 0, 0], [0, 0, 1], 0.5)` typechecks, including when the inputs are triples returned by `interpolateSrgb`. The cast treats missing alpha as a number, the alpha calculation yields NaN, and `mixColor` returns a fully clear result. The signature should require the documented four RGBA channels.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: unconstrained array inputs are cast to RGBA tuples
- confidence: sure

## A mixed-unit stroke tween treats world dash offsets as screen pixels
- where: packages/paint/src/lerpPaint.ts:219 (lerpStroke)
- scenario: Tween a world-width stroke with dash offset 10 into a screen-width stroke with dash offset 0 while zoomed to 4×. Just before the unit switch, the offset of about 5 world units reads as about 20 screen pixels. Just after, the same numeric offset reads as about 5 screen pixels. The code interpolates incompatible quantities to produce an extra dash-phase jump, even if the endpoints use dash and width values that look identical at that zoom.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: dash offset interpolation ignores the width unit switch
- confidence: sure

## Shared unresolved stop colors bypass the fallback for gradients that cannot mix
- where: packages/paint/src/lerpPaint.ts:112 (lerpGradient)
- scenario: Tween two matching gradients from `var(--brand)` to white, with linear easing on one and `{ steps: 2 }` on the other. The mixed-ramp sampler cannot read the variable and returns null, but the stopwise fallback succeeds because both variable strings are equal. The tween switches abruptly from a smooth ramp to steps at halfway while continuing to interpolate the geometry. The documented fallback for an unmixable gradient pair holds the first paint whole until halfway and then switches to the second.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: an unmixable sampled ramp is treated as a request for stopwise blending
- confidence: sure

## Browser-path color validation rejects colors with punctuation in comments
- where: packages/paint/src/cssColor.ts:44 (couldBeColor)
- scenario: Pass `rgb(255 0 0) /* [brand] */` to `parsesAsColor` in a browser. CSS treats the comment as trivia, but the bracket guard rejects the input before CSS.supports can validate it. Token type inference can therefore label the value a string instead of a color.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: delimiter checks scan CSS comments as syntax
- confidence: sure

## Files read

packages/paint/src/alignedStrokeRect.ts
packages/paint/src/chromaCurve.ts
packages/paint/src/color.ts
packages/paint/src/colorSpaces.ts
packages/paint/src/commandPaint.ts
packages/paint/src/contrast.ts
packages/paint/src/cssColor.ts
packages/paint/src/ease.ts
packages/paint/src/frozenRamps.fixture.ts
packages/paint/src/gamut.ts
packages/paint/src/gradient.ts
packages/paint/src/hex.ts
packages/paint/src/hexAlpha.ts
packages/paint/src/hsl.ts
packages/paint/src/hue.ts
packages/paint/src/index.ts
packages/paint/src/isPaint.ts
packages/paint/src/lerpPaint.ts
packages/paint/src/lerpRamps.ts
packages/paint/src/markerRef.ts

<!-- done: 8 findings, files read: 20 -->
