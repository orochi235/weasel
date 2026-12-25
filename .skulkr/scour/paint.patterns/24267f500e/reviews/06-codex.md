## A marker-only stroke shares its key with an absent stroke
- where: packages/paint/src/paintKey.ts:89 (strokeKey)
- scenario: A stroke with only a built-in arrow in markerEnd still draws its marker under resolveStroke. Its key is 'none', identical to a stroke with no marker or a stroke with a different marker. Cache or equality callers using the documented drawing equivalence lose these distinctions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: line ink predicate gates the entire stroke key
- confidence: sure

## Scaling a dash preserves literal types that the returned values no longer satisfy
- where: packages/paint/src/paint.ts:329 (scaledDash)
- scenario: Pass a stroke whose dashOffset is 2 as const and scale it by 3. The returned dashOffset still typechecks as the literal 2, but is 6 at runtime. The same problem affects a dash typed as a tuple of literal lengths.
- evidence: read
- severity: low
- fix:
- size: design
- cause: generic return type preserves narrowed fields that are rewritten
- confidence: sure

## An unrecognized nine-character hex string loses characters in solid paint
- where: packages/paint/src/paintDefaults.ts:73 (hasHexAlpha)
- scenario: Pass '#123456gg' through solid while editing a color string. toHex8 returns the unrecognized input unchanged, so the length-only test passes. solid then strips 'gg' and paints '#123456', despite promising to preserve colors it cannot read. paintWithColor also drops the previous opacity on this path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: normalization passthrough mistaken for successful validation
- confidence: sure

## A hard stop at the end of a ramp becomes a visible blend
- where: packages/paint/src/paintPreview.ts:75 (rampSamples)
- scenario: Preview a linear gradient with red at 0 and 1, then blue also at 1. The actual ramp is red up to 1 and blue at 1. The CSS preview supplies only blue at 100%, so CSS blends red into blue over the last sample interval. The endpoint needs both the approaching red and the final blue.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint breaks are sampled only once
- confidence: sure

## Listing a palette sequence can resolve its self-reference differently from indexing it
- where: packages/paint/src/palette.ts:131 (resolvePaletteColors)
- scenario: Define a sequence whose only item is blue if ctx.resolve({ ref: 'self' }) succeeds and red otherwise, under the entry named 'self'. Indexed resolution marks self:0 before entering the factory, so the nested lookup returns null and the result is red. Listing calls the factory with an empty visiting set. The nested lookup resolves to red and succeeds, so the only listed item is blue.
- evidence: read
- severity: low
- fix:
- size: design
- cause: sequence factory receives inconsistent cycle-detection context
- confidence: sure

## A collapsed pattern x axis drops the remaining axis when edited
- where: packages/paint/src/patternTransform.ts:47 (decomposePatternTransform)
- scenario: Set scaleX to 0, scaleY to 1 and rotation to a quarter turn in a pattern transform editor. The surviving y column points along negative x. Decomposing and recomposing gives an effectively zero matrix because the decomposition forces zero rotation and uses only the y component for scaleY. The surviving axis can be represented by deriving rotation from that column.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero first column forces a fixed rotation
- confidence: sure

## A longer-hue CSS ramp cycles through hues between identical colors
- where: packages/paint/src/ramp.ts:55 (colorRampCss)
- scenario: Preview an OKLCH color ramp with two identical opaque red stops and hue set to 'longer'. CSS takes a full hue turn between equal hues, while the kit's lerpHueDeg deliberately holds equal hues fixed. The preview shows a multicolored strip for a constant ramp.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: CSS longer-hue semantics differ for equal hues
- confidence: sure

## Mesh preview layers accumulate the paint opacity
- where: packages/paint/src/paintPreview.ts:42 (meshPreview)
- scenario: In MeshEditor, preview a patch with four opaque red corners and paint opacity 0.5. At the top-left corner the half-opaque top-left radial sits over the half-opaque base, so the resulting opacity is at least 0.75. The rendered patch is 0.5 opaque throughout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paint opacity applied before layer compositing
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
