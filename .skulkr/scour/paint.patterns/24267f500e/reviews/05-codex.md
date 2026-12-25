## Malformed eight-digit hex is truncated into a different color
- where: packages/paint/src/paintDefaults.ts:60 (solid)
- scenario: A color control passes '#123456zz'. The helper should preserve unreadable colors as written, but returns { color: '#123456' }, turning invalid input into an opaque color. paintWithColor also treats the malformed suffix as explicit alpha and drops the previous opacity.
- evidence: read
- severity: low
- fix:
- size: line
- cause: toHex8 passes malformed text through, so output length alone cannot detect valid alpha
- confidence: sure

## A cycle in a sequence factory resolves differently through enumeration and indexing
- where: packages/paint/src/palette.ts:132 (resolvePaletteColors)
- scenario: Define an entry 'accent' whose generator yields blue if ctx.resolve({ ref: 'accent' }) succeeds and red otherwise. Resolving index 0 directly yields red because its own ref is active. Reading the first result through resolvePaletteColors yields blue because the generator's context starts empty, allowing it to resolve its own index through a nested generator.
- evidence: read
- severity: low
- fix:
- size: design
- cause: enumeration tracks the active slot only while resolving the yielded source and excludes generator execution
- confidence: sure

## A hard stop at the end of a gradient becomes a gradual blend in the preview
- where: packages/paint/src/paintPreview.ts:75 (rampSamples)
- scenario: Preview a gradient with red stops at 0 and 1 followed by blue at 1. The sampler returns red everywhere below 1, but the CSS preview blends from red at 95.8% to blue at 100%. The endpoint needs both its incoming color and its exact sampled color at 100%.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint breaks bypass the one-sided samples
- confidence: sure

## Image preview crops the picture it promises to show whole
- where: packages/paint/src/paintPreview.ts:149 (paintPreviewCss)
- scenario: Preview a 2:1 picture in a square chip. The CSS cover sizing cuts off a quarter of the source from each side, so the preview can hide distinctive features of a tile even though the helper says it shows the whole picture.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cover sizing crops when aspect ratios differ
- confidence: sure

## Image preview changes URLs containing raw line breaks
- where: packages/paint/src/paintPreview.ts:149 (paintPreviewCss)
- scenario: An image pattern uses a multiline SVG data URI with a raw newline between '<svg' and its first attribute. URL parsing for an image strips the newline, so a separate space before the attribute keeps the SVG valid. The preview writes a JSON backslash-n escape, which CSS reads as the letter n, changing the opening tag to '<svgn' and breaking the image.
- evidence: read
- severity: low
- fix:
- size: line
- cause: JSON string escaping used for a CSS string token
- confidence: sure

## Same-hue longer ramps disagree between numeric sampling and CSS
- where: packages/paint/src/ramp.ts:49 (colorRampCss)
- scenario: Build an HSL longer-hue ramp from '#ff0000' to '#800000'. The numeric colorRamp keeps the shared hue at red as lightness falls, but the CSS ramp sends the hue through an entire turn, putting cyan halfway through the strip.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: native CSS longer-hue semantics differ from the package's equal-hue rule
- confidence: sure

## Scaling a dash keeps its original literal values in the returned type
- where: packages/paint/src/paint.ts:329 (scaledDash)
- scenario: Call scaledDash({ dash: [2, 3] as [2, 3], dashOffset: 1 as const }, 2). A caller can assign the resulting dashOffset to a variable of type 1 and the first dash to type 2, but receives 2 and 4 respectively. Tuple and literal constraints on those fields must be widened when the lengths are replaced.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the generic result promises to preserve fields the function changes
- confidence: sure

## Marker-only strokes share a key with absent strokes
- where: packages/paint/src/paintKey.ts:88 (strokeKey)
- scenario: Key a marker-only stroke with an explicitly red embedded end marker and no line paint, then key an absent stroke. Both are 'none'. The text outline paint table in packages/text/src/glyphOutlines.ts:170 uses this key to store the full stroke, so runs with the same fill can take the other run's marker or lose their own when outlined.
- evidence: read
- severity: medium
- fix: packages/text/src/glyphOutlines.ts
- size: function
- cause: a ribbon-only identity is used for a stroke record that can also draw marker heads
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
<!-- done: 8 findings, files read: 17 -->
