## The paint guard accepts a texture with no handle
- where: packages/paint/src/isPaint.ts:13 (BUILTIN_SHAPES)
- scenario: A stored paint preference containing {"kind":"texture"} passes isPaint, so prefs-schema/src/repair.ts retains it instead of restoring the default. The built-in texture variant requires a handle with a string id and cannot be drawn from this stored value.
- evidence: read
- severity: medium
- fix: packages/paint/src/isPaint.ts
- size: line
- cause: built-in texture falls through the extension-kind path
- confidence: sure

## Uppercase CSS variable references bypass color validation
- where: packages/paint/src/cssColor.ts:20 (parsesAsColor)
- scenario: A browser caller validating "VAR(--brand)" or "rgb(VAR(--rgb))" gets true from CSS.supports, although this helper explicitly excludes variable references. The same input with lowercase "var" is rejected.
- evidence: read
- severity: low
- fix: packages/paint/src/cssColor.ts
- size: line
- cause: case-sensitive variable filter
- confidence: sure

## The non-browser color validator accepts malformed function bodies
- where: packages/paint/src/cssColor.ts:47 (isColorFunction)
- scenario: parsesAsColor("hwb(red)", null) returns true because the function name and closing parenthesis match. A browser rejects it because HWB requires hue, whiteness and blackness channels. A mistyped CSS color can pass validation outside the browser.
- evidence: read
- severity: medium
- fix: packages/paint/src/cssColor.ts
- size: function
- cause: unparsed function bodies validated by parentheses alone
- confidence: sure

## Legacy RGB mixes percentages and numbers that CSS rejects
- where: packages/paint/src/color.ts:222 (parseRgbFunction)
- scenario: "rgb(100%, 0, 0)" is accepted as opaque red by parseColor and the non-browser parsesAsColor fallback. In comma syntax the three channels must all be numbers or all percentages, so browser validation rejects the same color. Mixed units are valid in the space-separated form.
- evidence: read
- severity: medium
- fix: packages/paint/src/color.ts
- size: function
- cause: per-channel unit parsing omits the legacy uniform-unit rule
- confidence: sure

## Translucent OKLCh gradients advance hue at a different rate from CSS color mixes
- where: packages/paint/src/gradient.ts:75 (lerpPremultiplied)
- scenario: Halfway from opaque red to blue at 25% opacity, an OKLCh gradient passes 0.2 as the interpolation fraction for hue, lightness and chroma. CSS uses 0.5 for hue and 0.2 for the other channels. The package's float mix path already keeps hue at the original fraction, so these two paths give visibly different hues for the same stops and weights.
- evidence: read
- severity: medium
- fix: packages/paint/src/gradient.ts, packages/paint/src/colorSpaces.ts
- size: function
- cause: alpha-adjusted weight applied to polar hue
- confidence: sure

## CSS number parsing accepts a trailing decimal point
- where: packages/paint/src/color.ts:192 (cssNumber)
- scenario: A pasted "rgb(255. 0 0)" is recognized as red by parseColor and by non-browser parsesAsColor. CSS tokenization requires a digit after the decimal point, so the browser rejects the color.
- evidence: read
- severity: low
- fix: packages/paint/src/color.ts
- size: line
- cause: decimal subpattern allows zero fractional digits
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

<!-- done: 6 findings, files read: 16 -->
