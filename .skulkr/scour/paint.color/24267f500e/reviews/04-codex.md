## Legacy RGB accepts mixed percentages and numbers as a concrete color
- where: packages/paint/src/color.ts:222 (parseRgbFunction)
- scenario: A theme value mistyped as `rgb(100%, 0, 0)` resolves to opaque red in the renderer. CSS rejects that comma syntax because the RGB channels must all have the same unit category, so the parser should return null through tryParseColor and preserve the invalid-color fallback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: legacy mode is discarded before channel validation
- confidence: sure

## OKLCh gradients alpha-weight hue along with lightness and chroma
- where: packages/paint/src/gradient.ts:75 (lerpPremultiplied)
- scenario: Sample an OKLCh gradient halfway from red at alpha 1 to blue at alpha 0.25. The sampler advances hue only 20% along the arc, producing a redder color than CSS polar interpolation, which advances hue 50% while alpha-weighting lightness and chroma.
- evidence: read
- severity: medium
- fix: packages/paint/src/colorSpaces.ts
- size: function
- cause: one interpolation weight is used for both hue and rectangular components
- confidence: sure

## Server-side color validation accepts arbitrary text inside recognized CSS functions
- where: packages/paint/src/cssColor.ts:47 (isColorFunction)
- scenario: `parsesAsColor('lab(bogus)', null)` returns true because the parentheses balance, while browser validation rejects the same value. A misspelled color can pass validation during server-side ingestion and fail in the browser.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: balanced parentheses substitute for validation of the function arguments
- confidence: sure

## Texture paints can pass the storage guard without a texture handle
- where: packages/paint/src/isPaint.ts:13 (BUILTIN_SHAPES)
- scenario: A stored paint object `{ kind: 'texture' }` passes isPaint as if it were a registered custom kind. The built-in texture paint requires a handle with an id and cannot be drawn from this object.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: texture is absent from the built-in shape table
- confidence: sure

## A gradient fill switches on halfway through a fade from no fill
- where: packages/paint/src/lerpPaint.ts:53 (lerpPaint)
- scenario: Tween a path from no fill to a linear gradient with two opaque hex stops. lerpFill yields an empty fill at t=0.49 and the fully opaque gradient at t=0.5. The documented missing-side fade can preserve the gradient's geometry and ramp while interpolating its overall opacity from zero.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the missing-side branch handles only parseable solids
- confidence: sure

## Bounds-relative gradient creation writes absolute coordinates
- where: packages/paint/src/gradient.ts:176 (gradientForBounds)
- scenario: Ask for a bounds-relative linear gradient spanning a box at x=100, y=40 with width=200 and height=80. The helper writes endpoints (100,80) and (300,80). The renderer interprets these as fractions of the box, so the ramp lies far outside the shape. The bounds-relative endpoints should be (0,0.5) and (1,0.5).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: geometry is computed in box coordinates regardless of requested units
- confidence: sure

## The paint guard narrows custom paint color fields without checking their type
- where: packages/paint/src/isPaint.ts:29 (isPaint)
- scenario: A registered paint stores a numeric palette index as `{ kind: 'indexed', color: 3 }`. With an unknown input, a typechecked consumer can run `if (isPaint(value)) value.color?.trim()`, which throws. The predicate promises that any present color is a string, but accepts custom kinds without inspecting their color field.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the predicate promises a common color field that custom variants need not have
- confidence: sure

## Uppercase CSS variable references bypass the browser validation guard
- where: packages/paint/src/cssColor.ts:17 (parsesAsColor)
- scenario: In a browser, `parsesAsColor('VAR(--accent)')` can return true via CSS.supports while `parsesAsColor('var(--accent)')` returns false. CSS function names are case-insensitive and the unresolved reference should be rejected in both spellings.
- evidence: read
- severity: low
- fix:
- size: line
- cause: var detection is case-sensitive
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
<!-- done: 8 findings, files read: 16 -->
