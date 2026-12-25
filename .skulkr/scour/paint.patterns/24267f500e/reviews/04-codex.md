## Solid paint construction truncates malformed nine-character colors
- where: packages/paint/src/paintDefaults.ts:73 (hasHexAlpha)
- scenario: A paint field receiving "#ff0000zz" from a text input calls solid. toHex8 passes through the invalid input unchanged, so the length check accepts it and solid returns valid opaque red. The helper promises to preserve unreadable colors as written.
- evidence: read
- severity: low
- fix: packages/paint/src/paintDefaults.ts
- size: line
- cause: normalization pass-through mistaken for validation
- confidence: sure

## Stroke keys merge marker-only strokes with absent strokes
- where: packages/paint/src/paintKey.ts:88 (strokeKey)
- scenario: A stroke carrying only a built-in markerEnd resolves as drawn and renders a head on an open path. It shares the public stroke identity key "none" with an absent stroke, which draws nothing on the same path.
- evidence: read
- severity: medium
- fix: packages/paint/src/paintKey.ts
- size: function
- cause: key tests line ink alone
- confidence: sure

## Scaling a dash returns a type that still promises the original values
- where: packages/paint/src/paint.ts:329 (scaledDash)
- scenario: Passing a preset typed as { dashOffset: 2 } and scaling by 3 returns an object whose dashOffset still typechecks as literal 2, although its runtime value is 6. A caller can assign the result to an offset-2 preset without a type error.
- evidence: read
- severity: low
- fix: packages/paint/src/paint.ts
- size: design
- cause: changed fields preserve the input's narrowed type
- confidence: sure

## A hard gradient stop at the end of the ramp bleeds backward in the preview
- where: packages/paint/src/paintPreview.ts:70 (rampSamples)
- scenario: Preview stops red at 0, red at 1, blue at 1. The shared stop sampler returns red below 1 and blue at 1, but rampSamples emits only blue at 100%. CSS blends into blue across the final sample interval instead of maintaining the hard stop.
- evidence: read
- severity: medium
- fix: packages/paint/src/paintPreview.ts
- size: function
- cause: terminal break sampled on one side
- confidence: sure

## The image preview can request a different SVG data URI from the image paint
- where: packages/paint/src/paintPreview.ts:149 (paintPreviewCss)
- scenario: Use an inline SVG data URI containing raw tabs between attributes. The image URL parser strips those tabs. JSON.stringify emits backslash-t in the CSS string, where the CSS tokenizer interprets it as an escaped letter t. The swatch requests modified SVG markup and can fail to decode the image. Quotes and backslashes are separate from the control characters that need CSS-specific escaping.
- evidence: read
- severity: low
- fix: packages/paint/src/paintPreview.ts
- size: function
- cause: JSON escaping used for CSS strings
- confidence: sure

## A sequence factory can run outside palette cycle tracking
- where: packages/paint/src/palette.ts:132 (resolvePaletteColors)
- scenario: A sequence factory calls ctx.resolve({ ref: "shades" }) for its own sequence's base color and uses a literal fallback when that returns null. Bulk iteration runs the factory with an empty visiting set, so it starts a second factory invocation for its own first item and receives that fallback item as its base. Single-item resolution of index 0 catches the cycle immediately, so the two paths can return different first colors if the factory derives a color from the base.
- evidence: read
- severity: medium
- fix: packages/paint/src/palette.ts
- size: design
- cause: factory executes with different reference ancestry on bulk and indexed reads
- confidence: sure

## Decomposing a collapsed rotated tile can erase its remaining axis
- where: packages/paint/src/patternTransform.ts:46 (decomposePatternTransform)
- scenario: A tile transform [0, 0, 2, 0] collapses the x axis and preserves the y axis as a horizontal vector, as a zero x scale followed by a quarter-turn can do. Decomposition chooses zero rotation and zero y scale. Recomposing returns the zero matrix, so adjusting rotation through the pattern picker cannot recover the surviving axis.
- evidence: read
- severity: low
- fix: packages/paint/src/patternTransform.ts
- size: function
- cause: rotation fallback ignores a nonzero second column
- confidence: sure

## A gradient stop with an unresolved CSS variable can crash the layer chip
- where: packages/paint/src/paintPreview.ts:163 (paintChipColor)
- scenario: Open the Draw layers panel for a shape whose linear gradient contains a stop with color "var(--accent)". LayersPanel calls paintChipColor, which resolves the stop with the throwing parseColor path. The chip should fall back when it cannot compute a representative color, as paintPreviewCss already does for the same gradient.
- evidence: read
- severity: medium
- fix: packages/paint/src/paintPreview.ts
- size: function
- cause: throwing stop parser in a preview fallback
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
