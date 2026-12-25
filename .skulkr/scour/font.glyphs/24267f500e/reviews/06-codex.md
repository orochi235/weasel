## Keycap clusters without a variation selector bypass color glyph resolution
- where: packages/font/src/emojiCluster.ts:13 (hasEmojiPresentation)
- scenario: Paste the minimally qualified keycap 1⃣ (U+0031 U+20E3) into text on a platform that draws it in color → resolveGlyph rejects the cluster before trying the platform color rasterizer. The qualified spelling 1️⃣ reaches that rasterizer.
- evidence: read
- severity: low
- size: line
- cause: keycap detection requires U+FE0F
- confidence: sure

## SVG positive exponents corrupt rasterized path bounds
- where: packages/font/src/dynamic/glyphRasterizer.ts:83 (pathBounds)
- scenario: Call the canvas rasterizer with the absolute em-space outline `M1e+0 0L2e+0 0L2e+0 1L1e+0 1Z` → the bounds scanner splits the exponents into separate numbers and returns an x minimum of 0, so the bitmap includes a full em of unnecessary width on the left. Path2D reads those same coordinates as x=1 through x=2.
- evidence: read
- severity: low
- size: line
- cause: SVG number scanner omits positive exponent signs
- confidence: sure

## Disabling machine outlines during the permission prompt leaves them enabled
- where: packages/font/src/machineFonts.ts:138 (enableMachineFontOutlines)
- scenario: Enroll Georgia, call enableMachineFontOutlines, then call disableMachineFontOutlines while the browser's permission prompt is open. Grant the request → the awaiting enable still registers the outlines and pushes their release after disable has drained the array.
- evidence: read
- severity: medium
- size: function
- cause: disable tracks completed holds only
- confidence: sure

## Machine font probes misread family names containing literal quotes
- where: packages/font/src/machineFonts.ts:70 (isInstalled)
- scenario: Pass an installed family such as a company font named `Acme "Display"` to the documented custom candidate list → the interpolated canvas font shorthand is invalid. The canvas retains the previous font, so the width comparison can claim success based on that previous font. The shape probe has the same escaping bug and can then drop the candidate based on another family's pixels.
- evidence: read
- severity: low
- size: line
- cause: CSS font family interpolation omits escaping
- confidence: sure

## The machine font menu drops distinct families that share a regular face
- where: packages/font/src/machineFonts.ts:96 (withoutAliases)
- scenario: Supply two installed families from a font collection whose regular Latin glyphs match but whose bold faces differ → the second survives and the first is omitted from registerAvailableFonts. The probe checks only the default face and six characters, so it cannot distinguish these usable families.
- evidence: read
- severity: low
- size: design
- cause: regular-face pixel equivalence treated as family equivalence
- confidence: sure

## Failed first atlas loads retain empty URL maps
- where: packages/font/src/heldFontUrls.ts:72 (releaseFontUrls)
- scenario: A host registers each document's font under a distinct family name, with broken atlas URLs across successive documents → each failure removes the last variant entry but leaves the family key and its empty Map in held for the lifetime of the module.
- evidence: read
- severity: low
- size: line
- cause: empty family maps are retained
- confidence: sure

## A JSON array passes face metrics block validation
- where: packages/font/src/faceMetrics.ts:159 (parseFaceMetrics)
- scenario: Load an atlas JSON with `"faceMetrics": []` from an exporter that emitted an array for its empty block → parsing silently treats the malformed block as absent. The documented validation rejects a present malformed block.
- evidence: read
- severity: low
- size: line
- cause: object check includes arrays
- confidence: sure

## Sharper emoji bakes disappear while crossing to a lower zoom level
- where: packages/font/src/dynamic/sharpColor.ts:106 (sharperColorGlyph)
- scenario: Start at 5 device pixels per base texel and let level 3 land, then zoom to 3 pixels per texel for the first time → the lookup queues level 2 and serves the blurry base bitmap until it lands. Level 3 is already available and could serve the interim frame.
- evidence: read
- severity: low
- size: function
- cause: fallback search excludes levels above the requested one
- confidence: sure

## Warning deduplication retains document font names for the life of the process
- where: packages/font/src/fallback.ts:66 (claimFallbackWarning)
- scenario: A long-running document viewer using the default substitute policy opens documents with different missing family names → each new name contributes keys via the missing-family warning and those strings remain in the Set after the documents close. Both available clear paths are test resets.
- evidence: read
- severity: low
- size: design
- cause: process-wide warning cache has no eviction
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
