## Legacy RGB accepts mixed numeric and percentage channels
- where: packages/paint/src/color.ts:222 (parseRgbFunction)
- scenario: `rgb(255, 50%, 0)` produces an orange RGBA tuple in the engine. CSS rejects mixed channel types in comma syntax, so the same value is rejected by the browser-backed color validator. Space-separated syntax can continue to mix the types.
- evidence: read
- severity: low
- fix: packages/paint/src/color.ts
- size: function
- cause: channel types are checked independently in legacy syntax
- confidence: sure

## Blue gamut clipping can stop before a more saturated in-gamut color
- where: packages/paint/src/colorSpaces.ts:93 (clipToGamut)
- scenario: Extend the chroma of the OKLCh coordinates from `hexToOklchDeg('#0000ff')` to 0.32 at the same hue and lightness, then convert back with `oklchDegToHex`. Along this ray the red linear channel dips below zero before returning to zero at the original blue. The binary search excludes the blue boundary and settles for a lower-chroma, lighter-looking blue even though the original blue lies closer to the request at the same lightness and hue.
- evidence: read
- severity: medium
- fix: packages/paint/src/colorSpaces.ts
- size: function
- cause: binary search assumes the in-gamut portion of the chroma ray is contiguous
- confidence: likely

## Unresolved uppercase CSS variables pass the color validator
- where: packages/paint/src/cssColor.ts:17 (parsesAsColor)
- scenario: In the browser-backed token panel, `VAR(--accent)` passes the color check because CSS recognizes the function case-insensitively and the prefilter checks only lowercase `var(`. Both spellings should be excluded.
- evidence: read
- severity: low
- fix: packages/paint/src/cssColor.ts
- size: line
- cause: case-sensitive variable check
- confidence: sure

## Texture paints without a handle pass storage validation
- where: packages/paint/src/isPaint.ts:15 (BUILTIN_SHAPES)
- scenario: A stored paint preference containing `{"kind":"texture"}` passes `packages/prefs-schema/src/repair.ts` in place of its default, although it cannot draw without a texture handle.
- evidence: read
- severity: medium
- fix: packages/paint/src/isPaint.ts
- size: line
- cause: built-in texture falls through to custom-kind allowance
- confidence: sure

## The paint guard promises a string color on custom paints with numeric colors
- where: packages/paint/src/isPaint.ts:29 (isPaint)
- scenario: Given imported JSON `{"kind":"custom","color":123}`, a caller can typecheck `value.color?.toLowerCase()` inside the successful guard branch. The guard accepts the object and the method call throws.
- evidence: read
- severity: medium
- fix: packages/paint/src/isPaint.ts
- size: design
- cause: type predicate is narrower than accepted shape
- confidence: sure

## Fading in a gradient fill makes it appear at full opacity halfway through
- where: packages/paint/src/lerpPaint.ts:53 (lerpPaint)
- scenario: Interpolate from no fill to an opaque red-to-blue linear gradient using `lerpFill`. At 0.49 there is no paint and at 0.5 the gradient is fully opaque. The documented fade calls for increasing opacity with the same gradient geometry.
- evidence: read
- severity: medium
- fix: packages/paint/src/lerpPaint.ts
- size: function
- cause: missing-side opacity interpolation only handles parseable solids
- confidence: sure

## Hex normalization and alpha preservation disagree on trailing whitespace
- where: packages/paint/src/hexAlpha.ts:19 (hexAlpha)
- scenario: A picker merges its new `#00ff00` with a previous `#f008 ` copied into a color field. `toHex8` accepts the previous color as `#ff000088`, but `hexAlpha` rejects the raw length and the merge makes the result fully opaque.
- evidence: read
- severity: low
- fix: packages/paint/src/hexAlpha.ts
- size: function
- cause: raw length is checked before normalization
- confidence: sure

## An inset rectangle with round joins leaves holes at the original corners
- where: packages/paint/src/alignedStrokeRect.ts:8 (alignedStrokeRectHolds)
- scenario: A 40 by 30 rectangle with an 8-unit inner stroke and round joins passes the shortcut in `packages/stroke/src/tessellate/stroke.ts`. The centerline corner is inset by 4 on both axes, so its radius-4 outward arc misses the original corner. Clipping an inner stroke to the original rectangle reaches that corner.
- evidence: read
- severity: medium
- fix: packages/stroke/src/tessellate/stroke.ts
- size: function
- cause: shifted rectangle assumes square outside corners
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
