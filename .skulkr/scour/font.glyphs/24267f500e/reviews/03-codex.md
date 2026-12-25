## Keycaps without an explicit variation selector miss the emoji path

- where: packages/font/src/emojiCluster.ts:1 (hasEmojiPresentation)
- scenario: A pasted keycap such as `1\u20E3` remains one grapheme and can render as a color keycap on the platform, but the classifier only recognizes the version containing U+FE0F. The cluster skips the color-glyph path.
- evidence: read
- severity: low
- fix: packages/font/src/emojiCluster.ts
- size: line
- cause: mandatory variation selector in keycap branch
- confidence: likely

## Warning deduplication retains every distinct missing family for the life of the registry

- where: packages/font/src/fallback.ts:64 (claimFallbackWarning)
- scenario: A long-running editor opens documents containing different missing font names. Fallback warnings add those names to the shared set, and closing documents or changing fallback policy never releases them. The process retains each distinct key indefinitely.
- evidence: read
- severity: low
- fix: packages/font/src/fallback.ts
- size: function
- cause: unbounded process-wide warning set
- confidence: sure

## Font probing can report a family containing a double quote as installed when it is absent

- where: packages/font/src/machineFonts.ts:68 (isInstalled)
- scenario: A caller supplies a literal font family name containing a double quote to installedFamiliesIn or registerAvailableFonts. The generated CSS shorthand is invalid, so canvas keeps the last baseline font (sans-serif). Comparing that width with the monospace baseline returns true and can enroll an absent family.
- evidence: read
- severity: low
- fix: packages/font/src/machineFonts.ts
- size: line
- cause: unescaped CSS family interpolation
- confidence: sure

## Disabling machine outlines misses an enable that is still waiting for permission

- where: packages/font/src/machineFonts.ts:138 (enableMachineFontOutlines)
- scenario: An app starts enabling machine outlines, then disables them while the permission prompt or font reads are pending. Disable drains the releases already recorded. When the pending enable finishes, it records a new release and leaves those outline registrations active despite the disable.
- evidence: read
- severity: medium
- fix: packages/font/src/machineFonts.ts
- size: function
- cause: pending enable is invisible to disable
- confidence: sure

## Zooming out can discard an already available sharp color bake

- where: packages/font/src/dynamic/sharpColor.ts:106 (sharperColorGlyph)
- scenario: An emoji already has a level-2 bake at 3 device pixels per base texel. Zoom out to 1.5 and exhaust the frame bake budget before drawing it. The level-1 request queues, and the lookup skips the existing level-2 bake entirely. The emoji falls back to its soft base bitmap until level 1 lands even though a sharper bitmap is ready.
- evidence: read
- severity: low
- fix: packages/font/src/dynamic/sharpColor.ts
- size: function
- cause: fallback search excludes higher ready levels
- confidence: sure

## Alias detection can hide a distinct family with the same regular face

- where: packages/font/src/machineFonts.ts:93 (withoutAliases)
- scenario: A machine has two installed font families that share regular Latin glyphs, but have different italic or bold faces, as in a separately named local family with custom companion styles. Both pass the installed-width probe. The same regular probe pixels make the first disappear from the available font menu, so the caller cannot enroll its distinct variants through registerAvailableFonts.
- evidence: read
- severity: low
- fix: packages/font/src/machineFonts.ts
- size: design
- cause: one regular sample treated as family-wide identity
- confidence: sure

## A malformed faceMetrics array is accepted as an absent metrics block

- where: packages/font/src/faceMetrics.ts:157 (parseFaceMetrics)
- scenario: A caller loads atlas JSON containing `"faceMetrics": []`, for example an empty collection serialized by an atlas generator. The object guard accepts the array, all the named fields read as absent, and the atlas silently uses fallback metrics. The parser promises to reject a malformed block.
- evidence: read
- severity: low
- fix: packages/font/src/faceMetrics.ts
- size: line
- cause: object guard includes arrays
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
