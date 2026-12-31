## Pale and translucent color glyphs lose their intrinsic colors
- where: packages/font/src/dynamic/glyphRasterizer.ts:99 (premultipliedColor)
- scenario: A web font draws a pastel icon using opaque RGB (245, 245, 255), or draws a blue icon with every pixel below 50 percent opacity. Neither bake qualifies as color, so the glyph can be drawn as a monochrome mask in the run fill instead of retaining the font's colors.
- evidence: read
- severity: low
- size: function
- cause: fixed color and opacity thresholds
- confidence: sure

## Bitmap decode can change the numeric distance-field channels
- where: packages/font/src/fetchAtlasFace.ts:26 (fetchAtlasFace)
- scenario: An external MSDF atlas PNG tagged with a non-sRGB ICC profile is registered with its matching metrics. Bitmap decode still permits browser color-space conversion, which can change channel values even though the shader interprets them as distances. The median contour and edge coverage should use the encoded values.
- evidence: read
- severity: low
- size: line
- cause: default bitmap color-space conversion
- confidence: likely

## Missing-glyph warning recommends canvas enrollment after canvas fallback already failed
- where: packages/font/src/glyphWarnings.ts:21 (warnMissingGlyph)
- scenario: Under the default substitute policy, request a glyph missing from the atlas for a family that has no explicit canvas enrollment. If the browser measures no advance or ink for it, resolveGlyph has already tried the dynamic tier through resolveCanvasFallback. The warning nevertheless recommends registerCanvasFont for the same family, which changes neither the rasterizer nor the outcome.
- evidence: read
- severity: low
- fix: packages/font/src/resolveGlyph.ts
- size: function
- cause: warning uses enrollment as a proxy for whether fallback ran
- confidence: sure

## An old base color record can still serve or start sharp bakes after its face is refreshed
- where: packages/font/src/dynamic/sharpColor.ts:110 (sharperColorGlyph)
- scenario: Keep the public BmFontChar returned by DynamicFace.requestCluster, zoom to create a sharp bake, then refreshCanvasFont after the web font changes. Refresh drops queued work and clears the face's glyph maps, but the retained char still resolves to its old sharp source. Asking for its old level returns the previous pixels, and asking for a new level can combine the new face's pixels with the old baseline. Refresh should invalidate that source.
- evidence: read
- severity: low
- fix: packages/font/src/dynamic/dynamicFace.ts
- size: function
- cause: sharp source lifetime follows char reachability instead of face refresh
- confidence: sure

## Machine-font detection returns an empty list in an OffscreenCanvas worker
- where: packages/font/src/machineFonts.ts:47 (probeContext)
- scenario: A browser worker calls installedFamiliesIn(['Arial']) on a machine with Arial, or uses registerAvailableFonts with the default candidates. The dynamic atlas can rasterize installed faces through OffscreenCanvas in this worker, and the probe already knows how to read the worker's FontFaceSet, but its context setup returns null solely because document is absent. No candidate is ever measured.
- evidence: read
- severity: medium
- size: function
- cause: probe only creates an HTML canvas
- confidence: sure

## Generic CSS families are reported as installed fonts
- where: packages/font/src/machineFonts.ts:71 (isInstalled)
- scenario: A caller passes 'monospace' in a custom font menu's candidate list. The probe compares 'monospace, serif' against 'serif' and counts the width difference as an installed font named monospace. The CSS generic resolves even when the system has no family by that name.
- evidence: read
- severity: low
- size: line
- cause: probe accepts generic keywords as installed names
- confidence: sure

## Disabling machine outlines during permission still reports families as enabled
- where: packages/font/src/machineFonts.ts:166 (enableMachineFontOutlines)
- scenario: Call enableMachineFontOutlines, call disableMachineFontOutlines while the permission prompt is open, then grant access. The stale enable releases its newly registered faces because the generation changed, but its promise still resolves with the pre-release family list. A caller awaiting the documented list of upgraded families gets names whose upgrade was canceled.
- evidence: read
- severity: medium
- size: line
- cause: canceled enable returns pre-release result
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
<!-- done: 7 findings, files read: 17 -->
