## The color fallback accepts malformed functional colors in shadow tokens
- where: packages/paint/src/cssColor.ts:67 (isColorFunction)
- scenario: `parsesAsColor('rgb(calc(10))', null)` returns true because the outer parentheses balance and the body contains a nested function. The RGB function is missing two channels. TokenPanel explicitly uses this fallback for shadow parts, so it can accept `0 2px rgb(calc(10))` as a valid shadow even with browser support available.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested syntax bypasses channel validation
- confidence: sure

## The CSS color parser rejects comments between valid RGB channels
- where: packages/paint/src/color.ts:174 (splitChannels)
- scenario: `parseColor('rgb(255 /* red */ 0 0)')` throws because the comment's slash is taken as the alpha separator. CSS accepts that RGB spelling as opaque red, so the browser-backed color validator and the channel reader disagree.
- evidence: read
- severity: low
- fix: packages/paint/src/cssColor.ts
- size: function
- cause: raw separators scanned before CSS comments are removed
- confidence: sure

## Fading a solid changes its color spelling even at full strength
- where: packages/paint/src/lerpPaint.ts:42 (fadedPaint)
- scenario: `lerpPaint(undefined, { kind: 'solid', color: 'red' }, 1)` returns a new untagged `{ color: '#ff0000' }` even though the helper promises the original paint at full strength. A float CSS color also gets rounded to byte precision at this endpoint.
- evidence: read
- severity: low
- fix:
- size: line
- cause: solid conversion precedes the full-strength return
- confidence: sure

## A fading stroke's independently painted markers keep their original opacity
- where: packages/paint/src/lerpPaint.ts:189 (thinnedStroke)
- scenario: Fade in a stroke with an explicit red marker drawing through `lerpStroke(undefined, stroke, 0.5)`. The marker shrinks and the line fades to half opacity, but the marker fill remains opaque because its reference opacity is unchanged. The stroke is documented to fade as a whole.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: thinning scales marker size without scaling its own paint opacity
- confidence: sure

## Dash phase blends raw values across a change of units
- where: packages/paint/src/lerpPaint.ts:219 (lerpStroke)
- scenario: Animate from a width of 2 world units with a dash offset of 2 to a width of `{ px: 2 }` with a dash offset of 10. At a zoom of 2 the offsets represent 4 and 10 screen pixels. Before the width switches, the blended offset can already approach 12 screen pixels, then jumps to 6 pixels when the width switches. The phase should follow the chosen dash units or be converted before interpolation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: offsets interpolate independently of their unit-bearing width
- confidence: sure

## A documented non-finite dash offset erases the other endpoint's phase
- where: packages/paint/src/lerpPaint.ts:219 (lerpStroke)
- scenario: A dashed stroke with `dashOffset: NaN`, as used in packages/stroke/src/tessellate/stroke.dashOffset.test.ts, draws with zero phase by the Stroke contract. Interpolating it to a stroke with offset 8 feeds NaN into scalar lerp, producing a non-finite offset the stroke reader still reads as zero, instead of producing offset 4 at the midpoint.
- evidence: read
- severity: low
- fix:
- size: line
- cause: interpolation skips the dash reader's non-finite normalization
- confidence: sure

## Gradient interpolation rewrites the authored endpoints
- where: packages/paint/src/lerpPaint.ts:106 (lerpGradient)
- scenario: Interpolate two otherwise identical linear gradients whose first stop changes from `rgb(255 0 0 / 50%)` to blue. At t = 0 the first stop is rewritten to `#ff000080`, with alpha 128/255 instead of 0.5. The endpoint is documented to keep its own stops, and gradient tweens can end on this rewritten paint.
- evidence: read
- severity: low
- fix:
- size: line
- cause: endpoint bypasses ramp resampling but still blends stop colors
- confidence: sure

## A paint preference accepts an incomplete built-in pattern transform
- where: packages/paint/src/isPaint.ts:20 (BUILTIN_SHAPES)
- scenario: Load a stored paint preference containing `{"kind":"hatch","color":"red","transform":[1,0,0]}`. The paint preference check accepts it through isPaint. Pattern placement passes the incomplete transform to the renderer, which reads the missing fourth matrix component and cannot calculate valid tile coordinates. The storage guard should reject that malformed built-in paint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pattern shape check skips the optional placement fields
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
