## Color detection drops glyphs whose intrinsic paint is pale or translucent
- where: packages/font/src/dynamic/glyphRasterizer.ts:99 (premultipliedColor)
- scenario: Register a color icon font that paints an emoji cluster in solid #fff5e0, or paints its colored layers below 50% opacity. Canvas draws its own color, but no pixel qualifies under both thresholds, so requestCluster reports a miss and resolveColorCluster falls back to separate monochrome code points. Rasterizing against a second fill color would distinguish intrinsic paint even when it is pale, translucent, or white.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: fixed intensity and opacity thresholds stand in for fill-color dependence
- confidence: sure

## Resolved canvas faces lose their measured vertical metrics through faceMetricsOf
- where: packages/font/src/faceMetrics.ts:201 (faceMetricsOf)
- scenario: Register a canvas family and resolve its regular face. The dynamic face's measureFace writes ascent and descent to dynamicFace.font.faceMetrics, and glyphMetricsOf uses them for that run. Calling the public faceMetricsOf on the same result returns undefined, so consumers of that helper have to use defaults despite the resolved face having face metrics.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: missing canvas tier in the result lookup
- confidence: sure

## Atlas decoding can color-convert distance field channels
- where: packages/font/src/fetchAtlasFace.ts:26 (fetchAtlasFace)
- scenario: Register a hand-authored MSDF atlas whose PNG has an embedded non-sRGB profile, such as a linear RGB profile attached by the image export workflow. The decode disables premultiplication but leaves color-space conversion at the browser default. A color-managed decode can change the RGB distances before the texture is uploaded, shifting the shader's contour away from the original midpoint. Distance field texels need decoding with color-space conversion disabled.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: bitmap decode uses default color-space conversion
- confidence: likely

## A slow unrelated web font delays refreshing an already loaded canvas face
- where: packages/font/src/dynamic/fontLoads.ts:44 (watchFontLoads)
- scenario: Render a canvas family while its web font loads, with a second web font loading in the same FontFaceSet. Once the first face's load resolves, fresh Canvas 2D calls can draw it, but the atlas still serves its cached fallback advances and bitmaps until the second load finishes. If that fetch hangs, the cached fallback stays visible indefinitely. The only listener is loadingdone, which is dispatched after the set finishes its loading cycle.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: set-wide completion event used for per-face readiness
- confidence: sure

## Unqualified emoji ZWJ sequences can bypass whole-cluster rasterization
- where: packages/font/src/emojiCluster.ts:1 (hasEmojiPresentation)
- scenario: Paste the unqualified eye-in-speech-bubble sequence U+1F441 U+200D U+1F5E8. Both pictographs default to text individually and the sequence has no variation selectors. Even on a platform that draws the joined emoji in color, the regex rejects the cluster before resolveColorCluster can ask Canvas 2D to draw it. The run instead lays out the constituent code points separately.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: component presentation properties used to classify whole emoji sequences
- confidence: sure

## Disabling a pending machine-font upgrade still reports its families as upgraded
- where: packages/font/src/machineFonts.ts:166 (enableMachineFontOutlines)
- scenario: Enroll Impact, call enableMachineFontOutlines, then disable it while the permission prompt is open. Grant permission. The enable path releases the newly registered Impact outline and returns ['Impact'] anyway. A caller using the documented returned families to show upgrades reports one that is already gone.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: stale enable returns success data after releasing its registrations
- confidence: sure

## Machine-font detection skips workers with an available canvas
- where: packages/font/src/machineFonts.ts:47 (probeContext)
- scenario: Call installedFamiliesIn(['Arial']) or registerAvailableFonts in a browser worker whose OffscreenCanvas 2D context can measure Arial. The public API documents an empty list where there is no canvas to measure with, and the dynamic rasterizer already uses OffscreenCanvas in this environment. The machine probe returns no families before trying to measure any.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: probing requires document even when OffscreenCanvas is available
- confidence: sure

## Missing-glyph warnings blame font coverage when a canvas is unavailable
- where: packages/font/src/glyphWarnings.ts:23 (warnMissingGlyph)
- scenario: In server-side layout without Canvas 2D, register an explicit canvas family and resolve a missing atlas glyph. tryDynamicFace cannot create a rasterizer. The warning nevertheless tells the user that no installed font the browser matches has the character. The same family and character can render correctly in the browser. The warning needs the escalation failure reason to distinguish unavailable canvas from missing coverage.
- evidence: read
- severity: low
- fix: packages/font/src/resolveGlyph.ts, packages/font/src/canvasFallback.ts
- size: function
- cause: enrollment used as a proxy for successful rasterizer access
- confidence: sure

## Outline and atlas metrics interpret an incomplete vertical pair differently
- where: packages/font/src/glyphMetrics.ts:76 (outlineMetricsOf)
- scenario: Supply an OutlineParser that provides descent from its font's data and relies on the required ascender for ascent. The declared FaceMetrics type accepts faceMetrics with descent alone. Glyph metrics use that descent alongside the outline ascender, while atlasMetrics ignores the same partial pair and parseFaceMetrics rejects it in JSON. FaceMetrics documents an all-or-nothing vertical pair, which the type can enforce for custom parsers too.
- evidence: read
- severity: low
- fix: packages/font/src/faceMetrics.ts
- size: design
- cause: ascent and descent are independently optional
- confidence: sure

## Files read

packages/font/src/dynamic/fontLoads.ts
packages/font/src/dynamic/glyphRasterizer.ts
packages/font/src/dynamic/sharpColor.ts
packages/font/src/dynamic/shelfPack.ts
packages/font/src/emojiCluster.ts
packages/font/src/faceMetrics.ts
packages/font/src/fallback.ts
packages/font/src/familyFace.ts
packages/font/src/fetchAtlasFace.ts
packages/font/src/fontCatalog.ts
packages/font/src/fontStyle.ts
packages/font/src/glyphMetrics.ts
packages/font/src/glyphReady.ts
packages/font/src/glyphWarnings.ts
packages/font/src/heldFontUrls.ts
packages/font/src/index.ts
packages/font/src/machineFonts.ts

<!-- done: 9 findings, files read: 17 -->
