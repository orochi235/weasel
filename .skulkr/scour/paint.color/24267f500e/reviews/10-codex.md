## Longer hue interpolation takes the shorter arc for complementary hues
- where: packages/paint/src/hue.ts:18 (lerpHueDeg)
- scenario: An HSL ramp from red (0°) to cyan (180°) with `longer` passes through 90° at its midpoint, exactly like `shorter`. The corresponding CSS ramp emitted by `colorRampCss` takes the other semicircle through 270°.
- evidence: read
- severity: medium
- size: line
- cause: longer arc condition excludes exact half turns
- confidence: sure

## The browser color check rejects valid colors containing ordinary CSS comments
- where: packages/paint/src/cssColor.ts:45 (couldBeColor)
- scenario: A token written as `rgb(255 /* red; */ 0 0)` is a valid red in CSS. The semicolon is inside a comment, but the prefilter rejects the token before asking the browser, so the token panel can miss its color type.
- evidence: read
- severity: low
- size: function
- cause: delimiter checks scan comment contents
- confidence: sure

## Premultiplied blending accepts RGB triples and silently returns zero alpha
- where: packages/paint/src/gradient.ts:28 (lerpPremultiplied)
- scenario: Pass the two RGB tuples returned by `hslToSrgb` to the exported helper. Both arguments typecheck as `readonly number[]`, then `mixColor` reads missing alpha channels and its fallback returns a transparent result. The documented four-channel requirement should be enforced by the parameter types.
- evidence: read
- severity: low
- size: design
- cause: arbitrary arrays cast to RGBA tuples
- confidence: sure

## Fading a solid changes it even at the fully present endpoint
- where: packages/paint/src/lerpPaint.ts:42 (fadedPaint)
- scenario: `lerpPaint(undefined, { color: 'rgb(50% 0% 0%)' }, 1)` returns `{ color: '#800000' }`. The endpoint should return the original paint, as the fade contract promises. It instead replaces the authored color and changes the red channel from 0.5 to 128/255. Ordinary float CSS colors and explicit solid tags are affected.
- evidence: read
- severity: low
- size: line
- cause: full-share shortcut runs only for paints that cannot be read as solids
- confidence: sure

## A gradient with a shared CSS variable snaps between interpolation spaces during a tween
- where: packages/paint/src/lerpPaint.ts:112 (lerpGradient)
- scenario: Tween two linear gradients with stops `var(--accent)` and `white`, with `rgb` on one side and `oklch` on the other. Resampling fails because the variable has no numeric channels, but the fallback pairs the identical strings successfully. The result interpolates the geometry while switching its rendered color ramp at halfway, instead of holding the endpoint paint as documented for unreadable colors.
- evidence: read
- severity: medium
- size: function
- cause: failed resampling falls through to the equal-stop fast path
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

<!-- done: 5 findings, files read: 20 -->
