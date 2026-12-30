## Empty SVG paths return nonempty bounds by the rasterizer's documented convention
- where: packages/font/src/dynamic/glyphRasterizer.ts:82 (pathBounds)
- scenario: Pass an empty outline string to pathBounds. The geometry helper supplies the zero-size rectangle at the origin, so the result is [0, 0, 0, 0]. The documented min-above-max emptiness check then fails to recognize the empty outline. rasterizePath itself checks for positive extent and still returns a blank glyph.
- evidence: read
- severity: low
- size: line
- cause: geometry helper uses a different empty-bounds convention
- confidence: sure

## A cancelled machine-font upgrade reports that it enabled outlines
- where: packages/font/src/machineFonts.ts:160 (enableMachineFontOutlines)
- scenario: Enable outlines for an enrolled Arial while the browser's font permission prompt is pending, disable the upgrade, then grant permission. The old call releases the outlines it just registered but resolves with Arial in the returned list of upgraded families. The cancelled call should report no upgrade.
- evidence: read
- severity: medium
- size: line
- cause: cancelled call returns the pre-release result
- confidence: sure

## Machine-font discovery returns no families in workers with a usable canvas
- where: packages/font/src/machineFonts.ts:47 (probeContext)
- scenario: Call registerAvailableFonts in a browser worker with OffscreenCanvas and installed Arial. The dynamic rasterizer can measure and draw Arial there, and the probe's font-set lookup also supports workers. The probe exits when document is absent, so the public discovery call returns an empty list even though it has a usable canvas.
- evidence: read
- severity: medium
- size: function
- cause: probe requires a DOM canvas
- confidence: sure

## Canvas face metrics disappear through faceMetricsOf
- where: packages/font/src/faceMetrics.ts:197 (faceMetricsOf)
- scenario: Register a machine family with registerCanvasFont, resolve it, then read the public faceMetricsOf result. The dynamic face has measured em-space ascent and descent on dynamicFace.font.faceMetrics, and glyphMetricsOf reads them. faceMetricsOf returns undefined for that same face, losing its available vertical metrics.
- evidence: read
- severity: low
- size: line
- cause: canvas face arm omitted from metrics lookup
- confidence: sure

## Missing-glyph warning deduplication combines different atlas variants
- where: packages/font/src/glyphWarnings.ts:16 (warnMissingGlyph)
- scenario: Register regular and bold atlases for the same family, each missing an em dash, with no canvas glyph fallback. Lay out an em dash in both variants. The first warning claims a key made from the two family names and code point, suppressing the second warning even though it concerns a separate face and a separate atlas to rebake.
- evidence: read
- severity: low
- fix: packages/font/src/resolveGlyph.ts
- size: function
- cause: warning key omits face variant
- confidence: sure

## Machine-font discovery reports CSS generics as installed fonts
- where: packages/font/src/machineFonts.ts:71 (isInstalled)
- scenario: Supply 'serif' as a candidate to installedFamiliesIn. cssFamilyName emits the generic keyword, and '72px serif, monospace' selects the generic serif face. That differs from the monospace baseline on normal systems and reports 'serif' as installed, even though it names no installed family.
- evidence: read
- severity: low
- size: line
- cause: width probe accepts a generic selector as a named family
- confidence: sure

## The machine-font alias probe can hide a separate family with different character coverage
- where: packages/font/src/machineFonts.ts:99 (withoutAliases)
- scenario: Give the font picker two separately installed families whose regular faces share the Latin outlines and advances for RGQta@, such as a family and a local derivative that extends its non-Latin coverage. Both pass the presence probe. The earlier one disappears from the picker because those six glyphs hash identically, even when the two families draw a user's other characters differently.
- evidence: read
- severity: low
- size: design
- cause: equality of six sampled glyphs stands in for family identity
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
