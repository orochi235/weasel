## The fallback CSS color validator accepts invalid nested functions
- where: packages/paint/src/cssColor.ts:67 (isColorFunction)
- scenario: `parsesAsColor('rgb(calc(1 +) 0 0)', null)` returns true as soon as it sees a nested parenthesis. The browser rejects the incomplete calculation, so the same color field can validate differently in a browser and in a server or worker.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested syntax accepted by shape alone
- confidence: sure

## The fallback color validator rejects system colors in valid shadow values
- where: packages/paint/src/cssColor.ts:5 (KEYWORDS)
- scenario: A theme author uses `0 1px 2px CanvasText` for a shadow that follows the system palette. The token panel's shadow fallback calls `parsesAsColor(part, null)` for `CanvasText`. The fallback rejects it even though the same token is a valid color in a browser.
- evidence: read
- severity: low
- fix:
- size: line
- cause: system color keywords missing from fallback
- confidence: sure

## CSS comments inside supported RGB colors prevent parsing
- where: packages/paint/src/color.ts:174 (splitChannels)
- scenario: A caller supplies `rgb(255 /* red */ 0 0)` from a stylesheet. CSS accepts it as red, but `splitChannels` treats the comment as extra channel tokens, so `parseColor` throws and `tryParseColor` returns null.
- evidence: read
- severity: low
- fix:
- size: function
- cause: channel splitting sees CSS comments as tokens
- confidence: sure

## Paint validation accepts invalid stored opacity
- where: packages/paint/src/isPaint.ts:36 (isPaint)
- scenario: A paint preference is loaded from JSON as `{"color":"red","opacity":"50%"}`. The paint preference validator uses `isPaint` and retains it. A downstream tween multiplies the string by the parsed color alpha and emits a paint with `NaN` opacity. The malformed preference should fail validation before becoming an active paint.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: built-in shape predicates skip shared opacity
- confidence: sure

## A disappearing stroke keeps its marker's own paints at full opacity
- where: packages/paint/src/lerpPaint.ts:184 (scaledMarker)
- scenario: Tween from no stroke to a stroke with an embedded marker with a red fill and a fixed size of 24. At one-quarter progress the ribbon is a quarter as opaque and the marker is 6 units wide, but its red fill is still fully opaque. The documented whole-stroke fade should also reach the marker's own fill and outline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: thinning scales marker size without scaling marker opacity
- confidence: sure

## A gradient tween can erase a full hue sweep at its starting endpoint
- where: packages/paint/src/lerpPaint.ts:95 (mixStopColor)
- scenario: Start a longer-hue HSL gradient at stops `rgb(255 0.4 0)` and `rgb(255 0 0.4)`, then tween to a gradient of the same kind and stop count with different stop colors. The starting stops are on opposite sides of red and the longer arc crosses most of the color wheel. At `t = 0`, both starting stops are serialized to `#ff0000`. The sampler sees equal hues and the tween draws a flat red instead of the starting gradient.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: byte quantization rewrites authored endpoints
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

<!-- done: 6 findings, files read: 20 -->
