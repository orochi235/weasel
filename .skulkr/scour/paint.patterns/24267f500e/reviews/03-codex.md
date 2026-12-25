## Gradient previews smear a hard stop at the end of the ramp
- where: packages/paint/src/paintPreview.ts:70 (rampSamples)
- scenario: Preview a conic gradient with red at offsets 0 and 1, followed by blue at 1. Samples immediately before 1 are red, but the lone sample at 1 is blue, so CSS blends toward blue across the final sampling interval. The painted gradient stays red up to the seam.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint breaks sampled from one side
- confidence: sure

## Preview CSS collapses close but distinct authored stops
- where: packages/paint/src/paintPreview.ts:105 (sampledStops)
- scenario: A gradient with a black stop at 0.5001 and a white stop at 0.5004 previews both at 50.0%, turning a narrow ramp into a step. On a conic gradient the two angular positions likewise collapse.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed decimal rounding of stop positions
- confidence: sure

## A malformed long hex color can silently become a valid color
- where: packages/paint/src/paintDefaults.ts:73 (hasHexAlpha)
- scenario: Passing '#ff0000zz' from a color text field into solid() produces opaque '#ff0000'. toHex8 returns malformed input unchanged, so the length check accepts it as hex with alpha. solid() promises to preserve an unreadable color as written.
- evidence: read
- severity: low
- fix:
- size: line
- cause: normalization fallback mistaken for validation
- confidence: sure

## Indexed and bulk palette resolution disagree during sequence construction
- where: packages/paint/src/palette.ts:132 (resolvePaletteColors)
- scenario: A sequence named accent returns [ctx.resolve({ ref: 'accent' }) ? blue : red], using red when its own reference is cyclic. Resolving accent at index 0 marks the reference before calling the factory and yields red. Bulk iteration calls the factory with an empty visited set, so its lookup enters indexed resolution and gets red, causing the outer factory to yield blue for that same index.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unguarded sequence factory context in bulk resolution
- confidence: sure

## A palette color function that returns itself overflows the stack
- where: packages/paint/src/palette.ts:85 (visit)
- scenario: Two named entries store ColorFn values that return one another directly, as can happen when composing computed palette sources. Looking up either loops through the function branch until it throws a stack overflow. The resolver only detects cycles that pass through ColorRef values.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cycle tracking skips callable sources
- confidence: sure

## Pattern decomposition can erase the remaining axis of a collapsed transform
- where: packages/paint/src/patternTransform.ts:42 (decomposePatternTransform)
- scenario: An editor collapses the tile's X scale to zero while the tile is rotated 90 degrees. Decomposing the equivalent matrix [0, 0, -1, 0] gives both scales zero, so recomposing erases the surviving Y axis. This matrix can be represented by rotation π/2, scaleX 0, scaleY 1 and skewX 0.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero first column discards the second column's direction
- confidence: sure

## An unparsed gradient stop can crash a layer swatch
- where: packages/paint/src/paintPreview.ts:165 (paintChipColor)
- scenario: A scene carries a linear gradient with a valid CSS stop such as color(display-p3 1 0 0) that the kit parser cannot read. The LayersPanel asks paintChipColor for a representative color, which calls the throwing sampleGradientStops path during render. paintPreviewCss already detects an unreadable stop and returns undefined for a placeholder.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: throwing sampler in a presentation fallback
- confidence: sure

## Stroke keys collapse marker-only strokes into absent strokes
- where: packages/paint/src/paintKey.ts:89 (strokeKey)
- scenario: Convert two same-fill text runs to paths, with an end marker on one run's stroke and no line paint, and no stroke on the other. glyphOutlines.paintsOf gives both runs the same paint record because strokeKey returns 'none' for both. Depending on which run comes first the marker is dropped or the marker stroke is shared with the other run. resolveStroke preserves marker-only strokes and path rendering draws the heads separately.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stroke identity tests only shaft ink
- confidence: sure

## A zero-weight member can change the hue of a weighted mix
- where: packages/paint/src/mix.ts:46 (mixRgbaWeighted)
- scenario: Mix transparent red and opaque blue with equal weights in HSL. The hue moves halfway between them and the result is half-alpha magenta. Prepending any zero-weight member makes the first reduction combine two sides with zero weighted alpha, replacing transparent red with transparent black. Its hue is then treated as powerless, and the result becomes half-alpha blue. A member weighing nothing should leave the result intact.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero-weight member seeds the reduction
- confidence: sure

## CSS ramps take a full hue turn between shades of the same hue
- where: packages/paint/src/ramp.ts:55 (colorRampCss)
- scenario: Preview the stops '#ff0000' and '#800000' with HSL and longer hue. CSS sends their equal hues around a full turn, so the middle is cyan. Sampling those same endpoints with colorRamp or rampColor keeps the hue red throughout, as the kit's documented hue helper specifies.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: browser and kit use different equal-hue rules
- confidence: sure

## Files read

packages/paint/src/mix.ts
packages/paint/src/paint.ts
packages/paint/src/paintDefaults.ts
packages/paint/src/paintKey.ts
packages/paint/src/paintPreview.ts
packages/paint/src/paintValue.ts
packages/paint/src/palette.ts
packages/paint/src/patternPaint.ts
packages/paint/src/patternTransform.ts
packages/paint/src/pbt.fixture.ts
packages/paint/src/ramp.ts
packages/paint/src/resolvePaint.ts
packages/paint/src/scalar.ts
packages/paint/src/shortArc.ts
packages/paint/src/strokeTrim.ts
packages/paint/src/texture.ts
packages/paint/src/vertexWidth.ts

<!-- done: 10 findings, files read: 17 -->
