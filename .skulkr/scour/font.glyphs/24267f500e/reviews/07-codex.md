## Color glyph detection discards pale and translucent intrinsic ink
- where: packages/font/src/dynamic/glyphRasterizer.ts:92 (premultipliedColor)
- scenario: A custom color font draws an emoji in opaque pale yellow (#fffaf0), or uses translucent red throughout. Canvas returns intrinsic RGBA, but every pixel fails the detection thresholds. The color raster is discarded and the glyph is painted as a monochrome mask in the text color.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hard channel and alpha thresholds used to identify intrinsic color
- confidence: sure

## Machine outline enable reports an upgrade after disable has canceled it
- where: packages/font/src/machineFonts.ts:160 (enableMachineFontOutlines)
- scenario: Start enabling outlines for installed Arial, disable while the local-font query or font read is pending, and await the original enable call. It releases the resulting registrations and still resolves with Arial in the list of upgraded families, so a caller using that list reports outlines available after they were removed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cancellation releases the hold but returns the pre-release result
- confidence: sure

## Probing only Latin glyphs hides installed CJK font families
- where: packages/font/src/machineFonts.ts:99 (withoutAliases)
- scenario: An app passes installed Noto Sans CJK JP and Noto Sans CJK SC to registerAvailableFonts. Both have the same Latin glyphs used by the bitmap probe, but draw language-specific Han characters differently. The equality check drops the Japanese family as an alias, so the app's font menu cannot offer both installed faces.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: equality on six Latin glyphs treated as identity across the font
- confidence: likely

## The missing-glyph warning reports absent coverage when canvas is unavailable
- where: packages/font/src/glyphWarnings.ts:16 (warnMissingGlyph)
- scenario: A server process uses registerCanvasFont for Arial and resolves an em dash missing from a baked atlas. With no canvas on that process, resolveCanvasFallback returns null before measuring the dash. The warning nevertheless says that no installed font the browser matches has the character. It should identify the unavailable rasterizer instead of diagnosing font coverage from enrollment alone.
- evidence: read
- severity: low
- fix: packages/font/src/resolveGlyph.ts, packages/font/src/canvasFallback.ts
- size: function
- cause: explicit enrollment used as evidence that a coverage probe ran
- confidence: sure

## One failed atlas response waits for the other request before rejecting
- where: packages/font/src/fetchAtlasFace.ts:7 (fetchAtlasFace)
- scenario: A typo in the metrics URL returns a 404 immediately while the image server stalls before sending headers. Awaiting registerFont stays pending even though the metrics request has already made success impossible. A lazy face likewise stays pending and leaves its text blank while it waits for the unrelated image response.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: response status checked only after both fetches return
- confidence: sure

## Fallback warnings retain family names after documents close
- where: packages/font/src/fallback.ts:61 (claimFallbackWarning)
- scenario: A long-running SVG viewer opens and closes documents with different unregistered font-family values. SVG readTextStyle copies those names into text styles, and substitution records each distinct name in the warning gate. Closing documents releases their text but never releases those keys. The process-wide set grows without a bound as the viewer opens more documents.
- evidence: read
- severity: low
- fix:
- size: function
- cause: process-wide deduplication set with no eviction or production lifecycle
- confidence: sure

## Installed-family discovery returns an empty list in workers with a working canvas
- where: packages/font/src/machineFonts.ts:47 (probeContext)
- scenario: A dedicated Chromium worker uses installedFamiliesIn to discover Arial for the worker's canvas renderer. The worker has an OffscreenCanvas with a 2D context, and the dynamic tier can rasterize the family there. Discovery still returns an empty list because it exits whenever document is absent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: probe only creates a document canvas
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
