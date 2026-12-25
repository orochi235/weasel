## Keycap emoji without an explicit variation selector bypass color rendering
- where: packages/font/src/emojiCluster.ts:11 (hasEmojiPresentation)
- scenario: A pasted keycap grapheme such as 1 followed directly by U+20E3 has neither an Emoji_Presentation code point nor U+FE0F, so the color path is skipped even on platforms that render the legacy keycap sequence as one color glyph.
- evidence: read
- severity: low
- fix: packages/font/src/emojiCluster.ts
- size: line
- cause: keycap detection requires the optional selector
- confidence: likely

## Font warnings retain arbitrarily many document-supplied keys
- where: packages/font/src/fallback.ts:64 (claimFallbackWarning)
- scenario: A long-running editor opens documents referencing different unavailable font names or missing glyphs. Each distinct warning adds a permanent key, and closing a document does not reclaim any of them. The set can keep growing for the lifetime of the application.
- evidence: read
- severity: low
- fix: packages/font/src/fallback.ts
- size: function
- cause: unbounded process-wide warning deduplication
- confidence: sure

## A failed large color bake never asks for a smaller sharp bake
- where: packages/font/src/dynamic/sharpColor.ts:101 (sharperColorGlyph)
- scenario: A wide color glyph is first viewed at the highest zoom. Its 8× raster is wider than an atlas page, though its 4× raster fits. Only 8× is requested, and the loop merely inspects lower levels. The glyph keeps drawing from its base bitmap until somebody happens to view it at a lower zoom.
- evidence: read
- severity: low
- fix: packages/font/src/dynamic/sharpColor.ts, packages/font/src/dynamic/bakeQueue.ts
- size: function
- cause: lower levels are read but never requested on permanent failure
- confidence: sure

## Escaped font-family names can miss a web-font load notification
- where: packages/font/src/dynamic/fontLoads.ts:8 (familyKey)
- scenario: Register a canvas family using the CSS spelling "A\26 B" and load a web FontFace for "A&B". The load event refresh can compare the same name, but an event face that retains the escaped descriptor spelling is keyed as the literal escape while refreshFamilies decodes the canvas spelling. Glyphs measured before the load keep the fallback metrics and bitmaps.
- evidence: read
- severity: low
- fix: packages/font/src/dynamic/fontLoads.ts
- size: function
- cause: load event normalization drops quotes without decoding CSS escapes
- confidence: likely

## Disabling machine outlines during a permission prompt leaves them enabled afterward
- where: packages/font/src/machineFonts.ts:138 (enableMachineFontOutlines)
- scenario: Call enableMachineFontOutlines, then disableMachineFontOutlines while queryLocalFonts is waiting for permission. Disable drains the current releases. Granting permission afterward registers outlines and adds a new release, so the supposedly disabled feature stays on.
- evidence: read
- severity: medium
- fix: packages/font/src/machineFonts.ts
- size: function
- cause: disable only releases completed enable calls
- confidence: sure

## A double quote in a machine font name can produce a false installed match
- where: packages/font/src/machineFonts.ts:68 (isInstalled)
- scenario: Pass a custom candidate whose literal family name contains a double quote. Interpolating it unescaped invalidates the canvas font assignment. Canvas preserves the previous font, which can be the sans-serif baseline, so comparison with the monospace baseline can report the candidate installed even if it is absent. The shape probe makes the same invalid assignment.
- evidence: read
- severity: low
- fix: packages/font/src/machineFonts.ts
- size: function
- cause: raw family interpolation into quoted CSS
- confidence: sure

## Wrapped atlas URLs are truncated when read back
- where: packages/font/src/heldFontUrls.ts:40 (atlasUrlsOf)
- scenario: Register an atlas with a metrics URL copied with its trailing newline. Fetch accepts that URL by stripping the newline, and the registration succeeds. Reading atlasUrlsOf then returns an empty atlas URL because splitting on each newline treats the next field as empty.
- evidence: read
- severity: low
- fix: packages/font/src/heldFontUrls.ts
- size: function
- cause: URL pair uses a delimiter allowed in URL input
- confidence: sure

## An array silently passes faceMetrics validation
- where: packages/font/src/faceMetrics.ts:157 (parseFaceMetrics)
- scenario: An atlas generator or exporter emits faceMetrics: [] in its JSON. The parser accepts it as an empty metrics object and silently uses layout defaults. The contract says a present malformed block throws.
- evidence: read
- severity: low
- fix: packages/font/src/faceMetrics.ts
- size: line
- cause: typeof object test also accepts arrays
- confidence: sure

## The machine font picker drops distinct families with matching Latin probe glyphs
- where: packages/font/src/machineFonts.ts:96 (withoutAliases)
- scenario: Pass two installed families whose regular faces share the same Latin glyphs but have different script coverage, such as regional Noto Sans CJK families. They can draw the same RGQta@ probe pixels while producing different Han glyphs. The picker removes the earlier family, so it cannot be selected or enrolled through registerAvailableFonts.
- evidence: read
- severity: medium
- fix: packages/font/src/machineFonts.ts
- size: function
- cause: one Latin sample is treated as proof of family identity
- confidence: likely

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
