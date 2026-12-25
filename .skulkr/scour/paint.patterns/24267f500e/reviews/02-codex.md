## An unparseable gradient stop can crash a layer chip
- where: packages/paint/src/paintPreview.ts:165 (paintChipColor)
- scenario: A layer has a gradient with a CSS stop such as var(--accent). paintPreviewCss treats the unparseable stop as a missing preview, but the LayersPanel calls paintChipColor, which passes the stop through sampleGradientStops to throwing parseColor. The layer chip should fall back when no representative color can be computed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: throwing gradient sampler in a preview fallback
- confidence: sure

## A hard stop at the end of a gradient is smeared across the preview
- where: packages/paint/src/paintPreview.ts:75 (rampSamples)
- scenario: Preview a gradient whose stops are red at 0, red at 1, and blue at 1. The renderer's ramp is red until the endpoint, but 1 is sampled only as blue, so the browser interpolates a red-to-blue band across the last sample interval. The preview should emit the incoming red and the endpoint blue at 100%.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint breaks sampled from one side
- confidence: sure

## Stop position rounding erases narrow gradient bands
- where: packages/paint/src/paintPreview.ts:105 (sampledStops)
- scenario: Use hard stops to place a bright stripe between offsets 0.5001 and 0.5004 in a ramp shown in a wide preview. Both boundaries are emitted at 50.0%, so the CSS stripe has zero width even though the gradient has a nonzero band.
- evidence: read
- severity: low
- fix:
- size: line
- cause: CSS stop positions rounded to tenths of a percent
- confidence: sure

## A malformed eight-digit hex color can become a valid solid
- where: packages/paint/src/paintDefaults.ts:75 (hasHexAlpha)
- scenario: During text entry, pass #ff0000zz to solid. toHex8 returns the original malformed string, which still passes the length test, so solid truncates it to valid red. paintWithColor also treats it as carrying explicit alpha and drops existing opacity. The unreadable color should stay as written per solid's contract.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: normalization pass-through mistaken for success
- confidence: sure

## Whitespace around an opaque hex alpha changes recoloring behavior
- where: packages/paint/src/paintDefaults.ts:75 (hasHexAlpha)
- scenario: Recolor a 50%-opaque paint with pasted text " #ff0000ff ". The general parser accepts it as opaque red, but the hex-alpha detector misses it, so paintWithColor carries the old 50% opacity. The explicit ff channel should win just as it does without surrounding whitespace.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hex alpha detection uses untrimmed input
- confidence: sure

## The CSS ramp and numeric ramp disagree on a longer arc between equal hues
- where: packages/paint/src/ramp.ts:55 (colorRampCss)
- scenario: Build a longer-hue HSL ramp from #800000 to #ff0000. rampColor keeps hue at red while interpolating lightness because lerpHueDeg fixes equal hues in place. colorRampCss delegates longer hue to CSS, which takes a full turn for equal hues, so a ramp preview can show a rainbow for red-only samples.
- evidence: read
- severity: medium
- fix: packages/paint/src/hue.ts
- size: design
- cause: equal-hue policy differs between interpolation paths
- confidence: sure

## Decomposing a rotated zero-X-scale tile loses its remaining axis
- where: packages/paint/src/patternTransform.ts:46 (decomposePatternTransform)
- scenario: Compose a tile with scaleX 0, scaleY 1, and a quarter-turn, then read back and recompose its parts. Its surviving Y axis points along negative X, but decomposition fixes rotation to 0 and derives nearly zero scaleY, making both axes collapse. The second column can be preserved by recovering rotation and scale from that column.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero first column forces a horizontal frame
- confidence: sure

## Mesh swatches apply opacity separately to overlapping layers
- where: packages/paint/src/paintPreview.ts:48 (meshPreview)
- scenario: Preview a mesh whose first patch has four opaque red corners and whose opacity is 0.5. At a chip corner, a half-opaque radial already covers the half-opaque base, giving at least 0.75 alpha. The rendered mesh applies opacity once, giving 0.5.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: alpha applied before CSS layer compositing
- confidence: sure

## Indexed palette reads can replay generator prefixes exponentially
- where: packages/paint/src/palette.ts:94 (resolver)
- scenario: Define a generated tint sequence that yields a base and then computes tint i by calling ctx.resolve on tint i-1 in the generator body before yielding. Looking up tint 30 replays the prefix, whose calls to resolve each restart the generator and replay their prefixes again. Each recursive index differs, so cycle detection leaves an exponential walk that can stall an ordinary palette request.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: prior sequence items recomputed recursively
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
<!-- done: 9 findings, files read: 17 -->
