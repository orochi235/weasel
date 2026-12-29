## HSL interpolation discards the hue of low-saturation colors
- where: packages/paint/src/colorSpaces.ts:214 (lerpPolar)
- scenario: Interpolate from a low-saturation tint such as `hsl(120 0.005% 50%)` to a saturated red with the longer option. The tint's nonzero saturation falls below the shared cutoff, so the blend substitutes red's hue and stays red throughout the ramp. The input has an explicit green hue and a longer blend should travel around the wheel. OKLCh needs a conversion-noise threshold for grays, while exact HSL grays already have zero saturation.
- evidence: read
- severity: low
- fix: packages/paint/src/colorSpaces.ts
- size: function
- cause: shared achromatic threshold for differently scaled channels
- confidence: sure

## Equivalent encodings of gradient transparency produce different tweens
- where: packages/paint/src/lerpPaint.ts:113 (lerpGradient)
- scenario: Tween a constant opaque blue gradient to a constant red gradient with paint opacity zero. At halfway the stop blend still includes fully weighted red, then overall opacity halves the mixed color. Encoding the same transparent red endpoint as red stops with alpha zero gives blue at half opacity. Moving alpha between paint opacity and stop alpha should preserve the appearance of the tween, as it already does for solids.
- evidence: read
- severity: medium
- fix: packages/paint/src/lerpPaint.ts, packages/paint/src/lerpRamps.ts
- size: design
- cause: paint opacity omitted from premultiplied stop weights
- confidence: sure

## Paint tween endpoints can lose the authored color and alpha
- where: packages/paint/src/lerpPaint.ts:113 (lerpGradient), packages/paint/src/lerpPaint.ts:42 (fadedPaint)
- scenario: Tween a gradient with a stop `rgb(255 0 0 / 0.5)` to one whose corresponding stop is blue. At t=0 the stop is formatted as `#ff000080`, so sampling the first frame returns alpha 128/255 instead of the original 0.5. Fading in a solid with a fractional RGB channel also rounds that channel at full opacity. Exact endpoints should preserve the authored paint.
- evidence: read
- severity: low
- fix: packages/paint/src/lerpPaint.ts
- size: line
- cause: endpoint stops go through the intermediate hex formatter
- confidence: sure

## RGBA blending accepts RGB inputs and returns invalid channels
- where: packages/paint/src/gradient.ts:28 (lerpPremultiplied)
- scenario: A caller passes two RGB triples, for example `lerpPremultiplied([1, 0, 0], [0, 0, 1], 0.5)`. It typechecks through the public barrel. The implementation reads absent alpha channels and computes NaN color components. The public signature should require the four channels the helper documents and consumes.
- evidence: read
- severity: low
- fix: packages/paint/src/gradient.ts
- size: design
- cause: unchecked array-to-tuple assertion
- confidence: sure

## Gradient morphs can invent colors inside the expanded side of a hard stop
- where: packages/paint/src/lerpRamps.ts:174 (readWay)
- scenario: The source has a red-to-blue hard stop with both offsets at 0.5. The destination separates the corresponding offsets to 0.25 and 0.75 and uses a different interpolation space. The resampler treats the source's zero-width pair as a full 0-to-1 red-to-blue ramp before mixing the two. Colors that the source never painted at its hard stop contribute throughout the newly opened interval.
- evidence: read
- severity: medium
- fix: packages/paint/src/lerpRamps.ts
- size: design
- cause: zero-width spans normalized into ordinary ramps
- confidence: likely

## Supported color functions reject CSS comments between channel tokens
- where: packages/paint/src/color.ts:174 (splitChannels)
- scenario: Paste `rgb(255 /* red */ 0 0)` as a paint color. A browser recognizes the CSS color, while tryParseColor returns null because the parser treats the comment's slash as an alpha separator. Color sampling and mixing then reject a literal that the browser accepts.
- evidence: read
- severity: low
- fix: packages/paint/src/color.ts
- size: function
- cause: raw separator splitting without CSS comment handling
- confidence: sure

## Browser color detection rejects valid comments containing punctuation
- where: packages/paint/src/cssColor.ts:44 (couldBeColor)
- scenario: A user pastes `rgb(255 /* red; green and blue follow */ 0 0)`. Even with CSS.supports available, the detector rejects the semicolon inside the CSS comment before asking the browser.
- evidence: read
- severity: low
- fix: packages/paint/src/cssColor.ts
- size: function
- cause: shape filter examines CSS comment contents
- confidence: sure

## Fading out a stroke leaves its marker’s own paint fully opaque
- where: packages/paint/src/lerpPaint.ts:184 (scaledMarker)
- scenario: Fade a stroke with an inline SVG marker drawing whose fill is an opaque solid. At halfway the marker is shrunk and the line is half transparent, but the marker's explicit fill remains opaque. MarkerRef already supports scaling the opacity of a marker's own paint independently of the line paint. The documented whole-stroke fade should use it as well.
- evidence: read
- severity: medium
- fix: packages/paint/src/lerpPaint.ts
- size: function
- cause: marker size is scaled without its own paint opacity
- confidence: sure

## OKLCh interpolation can choose opposite arcs for the same antipodal pair
- where: packages/paint/src/colorSpaces.ts:84 (lerpOklch), packages/paint/src/colorSpaces.ts:214 (lerpPolar)
- scenario: Compare the two OKLCh interpolation paths for hues -90° and 90°. The radians helper accepts the signed angles returned by oklabToOklch and takes the positive half turn through 0°. The degree-based path normalizes them to 270° and 90° and takes the negative half turn through 180°. The same shortest-hue blend can pass through opposite colors depending on which conversion path the application uses.
- evidence: read
- severity: low
- fix: packages/paint/src/colorSpaces.ts
- size: function
- cause: half-turn tie resolved in two different angle ranges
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

<!-- done: 9 findings, files read: 20 -->
